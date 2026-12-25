#import "VpnDetectionSignals.h"

NSArray<NSString *> *VPNDSortedUnique(NSArray<NSString *> *names)
{
  return [[NSSet setWithArray:names].allObjects sortedArrayUsingSelector:@selector(compare:)];
}

static BOOL VPNDIsTunnelName(NSString *name)
{
  NSString *lower = name.lowercaseString;
  for (NSString *prefix in @[ @"tap", @"tun", @"ppp", @"ipsec", @"utun" ]) {
    if ([lower hasPrefix:prefix]) {
      return YES;
    }
  }
  return NO;
}

NSArray<NSString *> *VPNDTunnelInterfaces(NSDictionary *settings)
{
  if (settings == nil) {
    return nil;
  }
  // Missing without a network, and Apple doesn't document it: no answer, not an empty one.
  id scoped = settings[@"__SCOPED__"];
  if (![scoped isKindOfClass:[NSDictionary class]]) {
    return nil;
  }
  NSMutableArray<NSString *> *tunnels = [NSMutableArray array];
  for (id key in (NSDictionary *)scoped) {
    if ([key isKindOfClass:[NSString class]] && VPNDIsTunnelName(key)) {
      [tunnels addObject:key];
    }
  }
  return VPNDSortedUnique(tunnels);
}

NSNumber *VPNDOnVpn(NSArray<NSString *> *tunnels)
{
  if (tunnels == nil) {
    return nil;
  }
  for (NSString *name in tunnels) {
    if (![name.lowercaseString hasPrefix:@"ipsec"]) {
      return @YES;
    }
  }
  // An ipsec tunnel by itself is an IKEv2 VPN or the carrier's Wi-Fi calling, and its name doesn't say which.
  return tunnels.count > 0 ? nil : @NO;
}

NSString *VPNDProxy(NSDictionary *settings)
{
  id enabled = settings[@"HTTPEnable"];
  id host = settings[@"HTTPProxy"];
  id port = settings[@"HTTPPort"];
  if (![enabled isKindOfClass:[NSNumber class]] || [enabled intValue] != 1) {
    return nil;
  }
  if (![host isKindOfClass:[NSString class]] || [host length] == 0) {
    return nil;
  }
  if (![port isKindOfClass:[NSNumber class]] || [port intValue] <= 0) {
    return host;
  }
  return [NSString stringWithFormat:@"%@:%d", host, [port intValue]];
}
