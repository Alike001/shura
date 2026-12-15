// PKGPATH: gno.land/r/dev/test/z1

// Full lifecycle through the Wall: report, m-of-n decision, recusal,
// appeal to a fresh panel, restore, and the moderator report card.
package z1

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
	b      = testutils.TestAddress("bob")
	c      = testutils.TestAddress("carol")
	d      = testutils.TestAddress("dave")
)

func shown() bool {
	return strings.Contains(wall.Render(""), "buy cheap gold")
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(owner))
	shura.NewRoom(cross(cur), "tavern", "The public demo room")
	shura.Graduate(cross(cur), "tavern", "open", 2)

	for _, m := range []address{a, b, c, d, rep} {
		testing.SetRealm(testing.NewUserRealm(m))
		shura.Join(cross(cur), "tavern")
	}

	testing.SetRealm(testing.NewUserRealm(author))
	id := wall.Post(cross(cur), "buy cheap gold at scam.example")
	println("posted", id, "shown:", shown())

	testing.SetRealm(testing.NewUserRealm(rep))
	cid := wall.Report(cross(cur), id, "spam link")
	println("case", cid, "status:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"), "shown:", shown())

	testing.SetRealm(testing.NewUserRealm(a))
	shura.Vote(cross(cur), "tavern", cid, "hide", "obvious spam")
	println("after 1 vote:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"), "shown:", shown())

	testing.SetRealm(testing.NewUserRealm(author))
	shura.Reply(cross(cur), "tavern", cid, "it is a real shop")

	testing.SetRealm(testing.NewUserRealm(b))
	shura.Vote(cross(cur), "tavern", cid, "hide", "")
	println("after 2 votes:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"), "shown:", shown())

	testing.SetRealm(testing.NewUserRealm(rep))
	testing.SetRealm(testing.NewUserRealm(author))
	shura.Appeal(cross(cur), "tavern", cid, "my shop is real, here is the license")

	testing.SetRealm(testing.NewUserRealm(a))

	testing.SetRealm(testing.NewUserRealm(c))
	shura.Vote(cross(cur), "tavern", cid, "restore", "license checks out")
	testing.SetRealm(testing.NewUserRealm(d))
	shura.Vote(cross(cur), "tavern", cid, "restore", "")
	println("after appeal:", shura.StatusOf("tavern", "gno.land/r/dev/shura/wall", "1"), "shown:", shown())

	room := shura.Render("room/tavern")
	println("alice overturned once:", strings.Contains(room, "| 1 | 1 | 1 |"))
	println("---- case page ----")
	println(shura.Render("case/1"))
}

// Output:
// posted 1 shown: true
// case 1 status: Open shown: true
// after 1 vote: Open shown: true
// after 2 votes: Hidden shown: false
// after appeal: Restored shown: true
// alice overturned once: true
// ---- case page ----
// [Shura](/r/dev/shura) / [tavern](/r/dev/shura:room/tavern) / Case #1
//
// # Case #1: Restored
//
// > [!SUCCESS]
// > **Restored on appeal.** The first decision was reversed, and it counts on the record of those who voted to hide.
//
// ## What was reported
//
//
// > buy cheap gold at scam.example
//
//
//
// **Reason:** spam link
//
// Reported by [g1wfjhq…6pxh](/u/g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh) · written by [g1v96hg…950y](/u/g1v96hg6r0wf047h6lta047h6lta047h6lz0950y) · at block 123
//
// In `gno.land/r/dev/shura/wall`, item `1` · [see it in the app](/r/dev/shura/wall:post/1)
//
// ## Decision
//
// Hide **2** · Keep **0** · **2** matching votes decide
//
// | Member | Vote | Note |
// |---|---|---|
// | [g1v9kxj…40gh](/u/g1v9kxjcm9ta047h6lta047h6lta047h6lzd40gh) | hide | obvious spam |
// | [g1vfhky…vdhu](/u/g1vfhkyh6lta047h6lta047h6lta047h6l03vdhu) | hide |   |
//
// ## Appeal
//
// [g1v96hg…950y](/u/g1v96hg6r0wf047h6lta047h6lta047h6lz0950y) appealed: my shop is real, here is the license
//
// Restore **2** · Uphold **0** · **2** matching votes decide. Members who voted the first time sit this one out.
//
// | Member | Vote | Note |
// |---|---|---|
// | [g1vdshy…sz94](/u/g1vdshymmvta047h6lta047h6lta047h6l2asz94) | restore | license checks out |
// | [g1v3shv…7d9l](/u/g1v3shve2lta047h6lta047h6lta047h6lel7d9l) | restore |   |
//
// ## Timeline
//
// | Block | Who | What |
// |---|---|---|
// | 123 | [g1wfjhq…6pxh](/u/g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh) | Reported: spam link |
// | 123 | [g1v9kxj…40gh](/u/g1v9kxjcm9ta047h6lta047h6lta047h6lzd40gh) | Voted to hide: obvious spam |
// | 123 | [g1v96hg…950y](/u/g1v96hg6r0wf047h6lta047h6lta047h6lz0950y) | Replied: it is a real shop |
// | 123 | [g1vfhky…vdhu](/u/g1vfhkyh6lta047h6lta047h6lta047h6l03vdhu) | Voted to hide |
// | 123 | Shura | Decided to hide: 2 of 2 votes |
// | 123 | [g1v96hg…950y](/u/g1v96hg6r0wf047h6lta047h6lta047h6lz0950y) | Appealed: my shop is real, here is the license |
// | 123 | [g1vdshy…sz94](/u/g1vdshymmvta047h6lta047h6lta047h6l2asz94) | Voted to restore: license checks out |
// | 123 | [g1v3shv…7d9l](/u/g1v3shve2lta047h6lta047h6lta047h6lel7d9l) | Voted to restore |
// | 123 | Shura | Appeal won, restored: 2 of 2 votes |
