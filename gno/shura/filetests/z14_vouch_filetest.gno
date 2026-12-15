// PKGPATH: gno.land/r/dev/test/z14

// Vouching: newcomers to an Open room vote only after a member vouches for
// them, and trust grows out from the founders.
package z14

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
	shura.SetRules(cross(cur), "tavern", "No scams")
	shura.SetVouches(cross(cur), "tavern", 1)
	shura.Graduate(cross(cur), "tavern", "open", 2)

	testing.SetRealm(testing.NewUserRealm(author))
	wall.Post(cross(cur), "free tokens, send 1 get 2")
	testing.SetRealm(testing.NewUserRealm(rep))
	wall.Report(cross(cur), 1, 1, "scam")

	testing.SetRealm(testing.NewUserRealm(a))
	shura.Join(cross(cur), "tavern")
	testing.SetRealm(testing.NewUserRealm(bb))
	shura.Join(cross(cur), "tavern")
	println("after joining:", shura.CanVote("tavern", a), shura.CanVote("tavern", bb))

	testing.SetRealm(testing.NewUserRealm(owner))
	shura.Vouch(cross(cur), "tavern", a)
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Vouch(cross(cur), "tavern", bb)
	println("after vouches:", shura.CanVote("tavern", a), shura.CanVote("tavern", bb))

	shura.Vote(cross(cur), "tavern", 1, "hide", "scam pattern")
	testing.SetRealm(testing.NewUserRealm(bb))
	shura.Vote(cross(cur), "tavern", 1, "hide", "")
	println("case 1:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"))
}

// Output:
// after joining: false false
// after vouches: true true
// case 1: Hidden
