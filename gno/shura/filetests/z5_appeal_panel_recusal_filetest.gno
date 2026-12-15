// PKGPATH: gno.land/r/dev/test/z5

package z5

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
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Vote(cross(cur), "tavern", cid, "restore", "")
}

// Error:
// you voted the first time, so a fresh panel judges the appeal
