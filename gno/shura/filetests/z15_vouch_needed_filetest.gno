// PKGPATH: gno.land/r/dev/test/z15

// A newcomer who has no vouches yet cannot vote.
package z15

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/dev/shura"
	"gno.land/r/dev/shura/wall"
)

var (
	owner  = testutils.TestAddress("owner")
	author = testutils.TestAddress("author")
	rep    = testutils.TestAddress("reporter")
	a      = testutils.TestAddress("alice")
	bb     = testutils.TestAddress("bob")
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.NewRoom(cross(cur), "tavern", "demo")
	shura.SetVouches(cross(cur), "tavern", 1)
	shura.Graduate(cross(cur), "tavern", "open", 2)
	testing.SetRealm(testing.NewUserRealm(author))
	wall.Post(cross(cur), "hello")
	testing.SetRealm(testing.NewUserRealm(rep))
	wall.Report(cross(cur), 1, 0, "spam")
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Join(cross(cur), "tavern")
	shura.Vote(cross(cur), "tavern", 1, "hide", "")
}

// Error:
// you need 1 vouch(es) from members of tavern before you can vote
