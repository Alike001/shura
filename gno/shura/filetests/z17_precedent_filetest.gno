// PKGPATH: gno.land/r/dev/test/z17

// Precedent: a case shows how the room ruled before under the same rule.
package z17

import (
	"strings"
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
	shura.SetRules(cross(cur), "tavern", "No scams\nBe kind")
	shura.Graduate(cross(cur), "tavern", "open", 2)
	testing.SetRealm(testing.NewUserRealm(a))
	shura.Join(cross(cur), "tavern")
	testing.SetRealm(testing.NewUserRealm(bb))
	shura.Join(cross(cur), "tavern")

	testing.SetRealm(testing.NewUserRealm(author))
	wall.Post(cross(cur), "send 1 get 2")
	wall.Post(cross(cur), "my new realm is live")
	wall.Post(cross(cur), "airdrop, connect here")
	wall.Post(cross(cur), "you are all idiots")
	testing.SetRealm(testing.NewUserRealm(rep))
	wall.Report(cross(cur), 1, 1, "scam")
	wall.Report(cross(cur), 2, 1, "looks like a scam")
	wall.Report(cross(cur), 4, 2, "insult")
	testing.SetRealm(testing.NewUserRealm(owner))
	wall.Report(cross(cur), 3, 1, "phishing")

	testing.SetRealm(testing.NewUserRealm(a))
	shura.Vote(cross(cur), "tavern", 1, "hide", "")
	shura.Vote(cross(cur), "tavern", 2, "keep", "a real project")
	shura.Vote(cross(cur), "tavern", 3, "hide", "")
	testing.SetRealm(testing.NewUserRealm(bb))
	shura.Vote(cross(cur), "tavern", 1, "hide", "")
	shura.Vote(cross(cur), "tavern", 2, "keep", "")
	shura.Vote(cross(cur), "tavern", 3, "hide", "")

	j := shura.Render("api/case/4")
	println("rule 1 precedent:", strings.Contains(j, "\"precedent\":{\"hidden\":1,\"shown\":1,"))
	println("rule 2 case sees none:", strings.Contains(shura.Render("api/case/3"), "\"precedent\":{\"hidden\":0,\"shown\":0,\"cases\":[]}"))
	println("page:", strings.Contains(shura.Render("case/4"), "Earlier, under rule 1, this room hid **1** and kept **1**"))
}

// Output:
// rule 1 precedent: true
// rule 2 case sees none: true
// page: true
