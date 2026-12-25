#import "VpnDetection.h"
#import "VpnDetectionSignals.h"

#import <CFNetwork/CFNetwork.h>

#include <ifaddrs.h>
#include <net/if.h>

// The names of the interfaces that are up, or nil when the system won't list them.
static NSArray<NSString *> *_Nullable VPNDUpInterfaces(void)
{
  struct ifaddrs *list = NULL;
  if (getifaddrs(&list) != 0) {
    return nil;
  }
  NSMutableArray<NSString *> *names = [NSMutableArray array];
  for (struct ifaddrs *entry = list; entry != NULL; entry = entry->ifa_next) {
    if (entry->ifa_name == NULL || (entry->ifa_flags & IFF_UP) == 0) {
      continue;
    }
    NSString *name = [NSString stringWithUTF8String:entry->ifa_name];
    if (name != nil) {
      [names addObject:name];
    }
  }
  freeifaddrs(list);
  return VPNDSortedUnique(names);
}

static NSDictionary *_Nullable VPNDProxySettings(void)
{
  CFDictionaryRef settings = CFNetworkCopySystemProxySettings();
  if (settings == NULL) {
    return nil;
  }
  return (NSDictionary *)CFBridgingRelease(settings);
}

@implementation VpnDetection

// React Native calls this on its native modules' queue, not on the JavaScript thread.
- (void)readDevice:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSArray<NSString *> *interfaces = VPNDUpInterfaces();
  NSDictionary *settings = VPNDProxySettings();
  NSArray<NSString *> *tunnels = VPNDTunnelInterfaces(settings);
  NSString *proxy = VPNDProxy(settings);

  id onVpn = [NSNull null];
  if (tunnels != nil) {
    // @YES and @NO, so that JavaScript gets a boolean and not a number.
    onVpn = tunnels.count > 0 ? @YES : @NO;
  }
  resolve(@{
    @"onVpn" : onVpn,
    @"proxy" : proxy ?: (id)[NSNull null],
    @"interfaces" : interfaces ?: (id)[NSNull null],
    @"tunnelInterfaces" : tunnels ?: (id)[NSNull null],
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeVpnDetectionSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"VpnDetection";
}

@end
