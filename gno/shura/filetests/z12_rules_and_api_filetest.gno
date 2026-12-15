// PKGPATH: gno.land/r/dev/test/z12

// Rulebook: reports cite a rule, rules freeze when a room opens, and the
// JSON API reflects the case.
package z12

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
}

// Output:
// rules: 3 Be kind
// {"id":1,"room":"tavern","status":"Open","app":"gno.land/r/dev/shura/wall","item":"1","link":"/r/dev/shura/wall:post/1","excerpt":"send 1 \"GNOT\" get 2","author":"g1v96hg6r0wf047h6lta047h6lta047h6lz0950y","reporter":"g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh","reporters":1,"rule":1,"ruleText":"No scams or phishing","reason":"fake airdrop","opened":123,"decided":0,"board":false,"needed":2,"hide":1,"keep":0,"restore":0,"uphold":0,"first":[{"who":"g1v9kxjcm9ta047h6lta047h6lta047h6lzd40gh","choice":"hide","note":"","at":123}],"second":[],"precedent":{"hidden":0,"shown":0,"cases":[]},"timeline":[{"at":123,"who":"g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh","what":"Reported: breaks rule 1 (No scams or phishing): fake airdrop"},{"at":123,"who":"g1v9kxjcm9ta047h6lta047h6lta047h6lzd40gh","what":"Voted to hide"}]}
// {"address":"g1damkuetjta047h6lta047h6lta047h6lwwxf76","canVote":[{"id":1,"room":"tavern","status":"Open","app":"gno.land/r/dev/shura/wall","item":"1","link":"/r/dev/shura/wall:post/1","excerpt":"send 1 \"GNOT\" get 2","author":"g1v96hg6r0wf047h6lta047h6lta047h6lz0950y","reporter":"g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh","reporters":1,"rule":1,"ruleText":"No scams or phishing","reason":"fake airdrop","opened":123,"decided":0,"board":false,"needed":2,"hide":1,"keep":0,"restore":0,"uphold":0}],"aboutMe":[],"rooms":["tavern"],"pendingIn":[],"canVouch":[]}
// {"room":"tavern","app":"gno.land/r/dev/shura/wall","posts":[{"id":1,"author":"g1v96hg6r0wf047h6lta047h6lta047h6lz0950y","at":123,"text":"send 1 \"GNOT\" get 2","status":"Open","case":1}]}
// {"realm":"gno.land/r/dev/shura","height":123,"rooms":[{"name":"tavern","about":"demo","owner":"g1damkuetjta047h6lta047h6lta047h6lwwxf76","mode":"Open","quorum":2,"created":123,"members":2,"vouches":0,"rules":["No scams or phishing","Be kind","No spam"],"stats":{"cases":1,"open":1,"hidden":0,"kept":0,"appeals":0,"restored":0,"upheld":0,"avgBlocksToDecide":0}}],"waiting":[{"id":1,"room":"tavern","status":"Open","app":"gno.land/r/dev/shura/wall","item":"1","link":"/r/dev/shura/wall:post/1","excerpt":"send 1 \"GNOT\" get 2","author":"g1v96hg6r0wf047h6lta047h6lta047h6lz0950y","reporter":"g1wfjhqmmjw3jhyh6lta047h6lta047h6lw96pxh","reporters":1,"rule":1,"ruleText":"No scams or phishing","reason":"fake airdrop","opened":123,"decided":0,"board":false,"needed":2,"hide":1,"keep":0,"restore":0,"uphold":0}],"recent":[]}
