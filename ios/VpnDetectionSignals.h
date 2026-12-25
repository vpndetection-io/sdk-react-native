#import <Foundation/Foundation.h>

// What is decided from the platform's answers, apart from the calls that fetch them.

#ifdef __cplusplus
extern "C" {
#endif

NSArray<NSString *> *_Nonnull VPNDSortedUnique(NSArray<NSString *> *_Nonnull names);

// The tunnels the system routes through now, from the proxy settings' `__SCOPED__` keys. A list of the
// interfaces themselves says nothing: every iPhone has utun interfaces up. Nil when settings is nil.
NSArray<NSString *> *_Nullable VPNDTunnelInterfaces(NSDictionary *_Nullable settings);

// The HTTP proxy as host:port, or nil when none is set.
NSString *_Nullable VPNDProxy(NSDictionary *_Nullable settings);

#ifdef __cplusplus
}
#endif
