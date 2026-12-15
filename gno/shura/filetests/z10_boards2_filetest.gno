// PKGPATH: gno.land/r/dev/test/z10

// boards2 adapter: a flag on a real boards2 board opens a Shura case and
// holds the board's hide action until the room votes to hide.
package z10

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	boards2 "gno.land/r/gnoland/boards2/v0"
	"gno.land/r/dev/shura"
)

// boards2's realm owner (GovDAO T1 multisig); only it can swap a board's policy.
const realmOwner address = "g1skl80cuz8zq3lul9pgz5pc35l2pfzgxgfpsqkx"

var (
	a = testutils.TestAddress("alice")
	b = testutils.TestAddress("bob")
	c = testutils.TestAddress("carol")
)

func visible() bool { return strings.Contains(boards2.Render("tavern-board"), "Free GNOT") }

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(realmOwner))
	shura.NewRoom(cross(cur), "boardroom", "Moderates tavern-board")
	shura.AddMember(cross(cur), "boardroom", a)
	shura.AddMember(cross(cur), "boardroom", b)
	shura.AddMember(cross(cur), "boardroom", c)
	shura.Graduate(cross(cur), "boardroom", "council", 2)

	bid := boards2.CreateBoard(cross(cur), "tavern-board", true, false)
	tid := boards2.CreateThread(cross(cur), bid, "Free GNOT", "send 1 get 2")
	p := shura.BoardPolicy(cross(cur), "boardroom", realmOwner)
	boards2.SetPermissions(cross(cur), bid, p)
	println("installed; visible:", visible())

	// alice flags on the board: a case opens, nothing is hidden yet
	testing.SetRealm(testing.NewUserRealm(a))
	boards2.FlagThread(cross(cur), bid, tid, "scam")
	println("after flag:", shura.StatusOf("boardroom", shura.BoardApp, "2/1"), "visible:", visible())

	// bob and carol vote in Shura; the second vote runs the board's own hide
	testing.SetRealm(testing.NewUserRealm(b))
	shura.Vote(cross(cur), "boardroom", 1, "hide", "")
	println("after 1 vote:", shura.StatusOf("boardroom", shura.BoardApp, "2/1"), "visible:", visible())
	testing.SetRealm(testing.NewUserRealm(c))
	shura.Vote(cross(cur), "boardroom", 1, "hide", "known scam")
	println("after 2 votes:", shura.StatusOf("boardroom", shura.BoardApp, "2/1"), "visible:", visible())
}

// Output:
// installed; visible: true
// after flag: Open visible: true
// after 1 vote: Open visible: true
// after 2 votes: Hidden visible: false
