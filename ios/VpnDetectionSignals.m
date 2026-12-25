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
  NSMutableArray<NSString *> *tunnels = [NSMutableArray array];
  id scoped = settings[@"__SCOPED__"];
  if ([scoped isKindOfClass:[NSDictionary class]]) {
    for (id key in (NSDictionary *)scoped) {
      if ([key isKindOfClass:[NSString class]] && VPNDIsTunnelName(key)) {
        [tunnels addObject:key];
      }
    }
  }
  return VPNDSortedUnique(tunnels);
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
