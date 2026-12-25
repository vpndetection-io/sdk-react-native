package io.vpndetection.reactnative

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import java.io.IOException
import java.net.NetworkInterface
import java.net.SocketException

/** `null` means the platform would not say. */
internal data class DeviceSignals(
    val onVpn: Boolean?,
    val proxy: String?,
    val interfaces: List<String>?,
    val tunnelInterfaces: List<String>?,
)

private val TUNNEL_PREFIXES = listOf("tun", "ppp", "wg", "ipsec", "utun", "tap", "pptp", "l2tp")

internal class DeviceCheck(private val context: Context) {
    fun read(): DeviceSignals {
        val names = upNames()
        return DeviceSignals(
            onVpn = hasVpnTransport(),
            proxy = networkProxy() ?: systemProxy(),
            interfaces = names,
            tunnelInterfaces = names?.filter(::isTunnelName),
        )
    }

    private fun hasVpnTransport(): Boolean? = readOrNull {
        val manager = context.getSystemService(ConnectivityManager::class.java) ?: return@readOrNull null
        val network = manager.activeNetwork ?: return@readOrNull null
        manager.getNetworkCapabilities(network)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
    }

    private fun networkProxy(): String? = readOrNull {
        val manager = context.getSystemService(ConnectivityManager::class.java) ?: return@readOrNull null
        val network = manager.activeNetwork ?: return@readOrNull null
        val proxy = manager.getLinkProperties(network)?.httpProxy ?: return@readOrNull null
        hostAndPort(proxy.host, proxy.port.takeIf { it > 0 }?.toString())
    }

    private fun systemProxy(): String? = readOrNull {
        hostAndPort(System.getProperty("http.proxyHost"), System.getProperty("http.proxyPort"))
    }

    private fun upNames(): List<String>? = readOrNull {
        NetworkInterface.getNetworkInterfaces()?.toList().orEmpty().filter(::isUp).map { it.name }.sorted()
    }

    // An interface that vanishes mid-read (a VPN stopping) throws from isUp: it is gone, not unreadable.
    private fun isUp(candidate: NetworkInterface): Boolean = try {
        candidate.isUp
    } catch (_: SocketException) {
        false
    }
}

private fun isTunnelName(name: String): Boolean {
    val lower = name.lowercase()
    return TUNNEL_PREFIXES.any { lower.startsWith(it) }
}

private fun hostAndPort(host: String?, port: String?): String? {
    val cleanHost = host?.trim().orEmpty()
    if (cleanHost.isEmpty()) {
        return null
    }
    val cleanPort = port?.trim().orEmpty()
    return if (cleanPort.isEmpty()) cleanHost else "$cleanHost:$cleanPort"
}

// OEM builds of the connectivity service throw arbitrary runtime exceptions at apps:
// no read may throw out of the check.
private inline fun <T> readOrNull(read: () -> T?): T? = try {
    read()
} catch (_: RuntimeException) {
    null
} catch (_: IOException) {
    null
}
