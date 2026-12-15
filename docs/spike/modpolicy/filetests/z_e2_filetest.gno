// PKGPATH: gno.land/r/spike/modpolicy/filetests/z_e2_filetest

package z_e2_filetest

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

	p := modpolicy.NewPolicy(cross(cur), "community", owner, "preapproved", 2)
	modpolicy.AddModerator(cross(cur), "community", m1)
	modpolicy.AddModerator(cross(cur), "community", m2)
	boards2.SetPermissions(cross(cur), bid, p)
	println("policy installed; thread visible:", visible())

	testing.SetRealm(testing.NewUserRealm(m1))
	modpolicy.PreApprove(cross(cur), "community", bid, tid)
	testing.SetRealm(testing.NewUserRealm(m2))
	modpolicy.PreApprove(cross(cur), "community", bid, tid)

	// enforcement step: anyone with flag permission submits to boards2
	boards2.FlagThread(cross(cur), bid, tid, "spam (approved 2/2)")
	println("after enforcement, visible:", visible())
}

// Output:
// policy installed; thread visible: true
// E2: votes 1 / 2 approved: false
// E2: votes 2 / 2 approved: true
// E2: action pre-approved, running boards2 callback now
// after enforcement, visible: false
