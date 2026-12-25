package io.vpndetection.reactnative

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.Executors

class VpnDetectionModule(reactContext: ReactApplicationContext) :
    NativeVpnDetectionSpec(reactContext) {

    // The interface scan blocks, so it stays off the thread React Native calls on.
    private val executor = Executors.newSingleThreadExecutor()

    override fun readDevice(promise: Promise) {
        executor.execute {
            try {
                promise.resolve(toMap(DeviceCheck(reactApplicationContext).read()))
            } catch (e: RuntimeException) {
                promise.reject("unreadable", e)
            }
        }
    }

    override fun invalidate() {
        executor.shutdown()
        super.invalidate()
    }

    private fun toMap(signals: DeviceSignals): WritableMap {
        val map = Arguments.createMap()
        val onVpn = signals.onVpn
        if (onVpn == null) map.putNull("onVpn") else map.putBoolean("onVpn", onVpn)
        map.putString("proxy", signals.proxy)
        map.putArray("interfaces", signals.interfaces?.let(::toArray))
        map.putArray("tunnelInterfaces", signals.tunnelInterfaces?.let(::toArray))
        return map
    }

    private fun toArray(names: List<String>): WritableArray {
        val array = Arguments.createArray()
        names.forEach(array::pushString)
        return array
    }

    companion object {
        const val NAME = NativeVpnDetectionSpec.NAME
    }
}
