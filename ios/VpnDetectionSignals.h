#import <Foundation/Foundation.h>

// What is decided from the platform's answers, apart from the calls that fetch them.

#ifdef __cplusplus
extern "C" {
#endif

NSArray<NSString *> *_Nonnull VPNDSortedUnique(NSArray<NSString *> *_Nonnull names);

// The tunnels the system routes through now, from the proxy settings' `__SCOPED__` keys. A list of the
// interfaces themselves says nothing: every iPhone has utun interfaces up. Nil when settings don't say.
NSArray<NSString *> *_Nullable VPNDTunnelInterfaces(NSDictionary *_Nullable settings);

// @YES or @NO, so that JavaScript gets a boolean and not a number, or nil when the tunnels don't say.
NSNumber *_Nullable VPNDOnVpn(NSArray<NSString *> *_Nullable tunnels);

// The HTTP proxy as host:port, or nil when none is set.
NSString *_Nullable VPNDProxy(NSDictionary *_Nullable settings);

#ifdef __cplusplus
}
#endif
