// PKGPATH: gno.land/r/dev/test/z11

package z11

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
	b      = testutils.TestAddress("bob")
	c      = testutils.TestAddress("carol")
)

func main(cur realm) {
	// setup: open room "tavern" (2 votes decide), a post by author, reported by rep.
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.NewRoom(cross(cur), "tavern", "")
	shura.Graduate(cross(cur), "tavern", "open", 2)
	for _, m := range []address{a, b, c, rep, author} {
		testing.SetRealm(testing.NewUserRealm(m))
		shura.Join(cross(cur), "tavern")
	}
	testing.SetRealm(testing.NewUserRealm(author))
	id := wall.Post(cross(cur), "hello")
	testing.SetRealm(testing.NewUserRealm(rep))
	cid := wall.Report(cross(cur), id, 0, "spam")
	_ = cid
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Vote(cross(cur), "tavern", cid, "hide", "")
	testing.SetRealm(testing.NewUserRealm(b))
	shura.Vote(cross(cur), "tavern", cid, "hide", "")
	testing.SetRealm(testing.NewUserRealm(author))
	shura.Appeal(cross(cur), "tavern", cid, "unfair")
	// Only c and the owner are eligible; one vote must not decide (quorum is 2).
	testing.SetRealm(testing.NewUserRealm(c))
	shura.Vote(cross(cur), "tavern", cid, "restore", "")
	println("after 1 appeal vote:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"))
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.Vote(cross(cur), "tavern", cid, "restore", "")
	println("after 2 appeal votes:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"))
}

// Output:
// after 1 appeal vote: Appealed
// after 2 appeal votes: Restored
