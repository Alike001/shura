// PKGPATH: gno.land/r/dev/test/z13

// Rules freeze once a room is Open.
package z13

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
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.NewRoom(cross(cur), "tavern", "demo")
	shura.SetRules(cross(cur), "tavern", "1. No scams or phishing\n2) Be kind\n\n- No spam")
	shura.Graduate(cross(cur), "tavern", "open", 2)
	println("rules:", len(shura.Rules("tavern")), shura.Rules("tavern")[1])

	testing.SetRealm(testing.NewUserRealm(author))
	wall.Post(cross(cur), "send 1 \"GNOT\" get 2")
	testing.SetRealm(testing.NewUserRealm(rep))
	wall.Report(cross(cur), 1, 1, "fake airdrop")
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Join(cross(cur), "tavern")
	shura.Vote(cross(cur), "tavern", 1, "hide", "")

	println(shura.Render("api/case/1"))
	println(shura.Render("api/queue/" + owner.String()))
	println(wall.Render("api/posts"))
	println(shura.Render("api/overview"))
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.SetRules(cross(cur), "tavern", "change the rules")
}

// Error:
// an Open room keeps the rules it opened with
