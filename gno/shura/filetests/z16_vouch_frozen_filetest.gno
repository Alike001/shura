// PKGPATH: gno.land/r/dev/test/z16

// The vouch rule freezes when a room opens: the owner cannot loosen it later.
package z16

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/dev/shura"
)

var (
	owner  = testutils.TestAddress("owner")
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.NewRoom(cross(cur), "tavern", "demo")
	shura.SetVouches(cross(cur), "tavern", 2)
	shura.Graduate(cross(cur), "tavern", "open", 2)
	shura.SetVouches(cross(cur), "tavern", 0)
}

// Error:
// an Open room keeps the vouch rule it opened with
