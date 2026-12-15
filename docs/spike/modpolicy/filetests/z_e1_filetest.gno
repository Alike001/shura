// PKGPATH: gno.land/r/spike/modpolicy/filetests/z_e1_filetest

package z_e1_filetest

import (
	"strings"
	"testing"

	"gno.land/p/gnoland/boards/v0"
	"gno.land/p/nt/testutils/v0"
	boards2 "gno.land/r/gnoland/boards2/v0"
	"gno.land/r/spike/modpolicy"
)

const owner address = "g1skl80cuz8zq3lul9pgz5pc35l2pfzgxgfpsqkx"

var (
	m1  = testutils.TestAddress("mod1")
	m2  = testutils.TestAddress("mod2")
	bid boards.ID
	tid boards.ID
)

func visible() bool {
	return strings.Contains(boards2.Render("spike-board"), "Spam")
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(owner))
	bid = boards2.CreateBoard(cross(cur), "spike-board", true, false)
	tid = boards2.CreateThread(cross(cur), bid, "Spam", "buy now")

	p := modpolicy.NewPolicy(cross(cur), "community", owner, "deferred", 2)
	modpolicy.AddModerator(cross(cur), "community", m1)
	modpolicy.AddModerator(cross(cur), "community", m2)
	boards2.SetPermissions(cross(cur), bid, p)
	println("policy installed; thread visible:", visible())

	// moderator 1 flags through boards2 -> policy holds it
	testing.SetRealm(testing.NewUserRealm(m1))
	boards2.FlagThread(cross(cur), bid, tid, "spam")
	println("after 1 flag, visible:", visible())

	// moderator 2 approves directly in our realm -> stored boards2 callback runs
	testing.SetRealm(testing.NewUserRealm(m2))
	modpolicy.Approve(cross(cur), "community", 1)
	println("after approval, visible:", visible())
}

// Output:
// policy installed; thread visible: true
// E1: held action 1 approvals 1 / 2
// after 1 flag, visible: true
// E1: approvals 2 / 2
// E1: threshold reached, executing stored boards2 callback
// after approval, visible: false
