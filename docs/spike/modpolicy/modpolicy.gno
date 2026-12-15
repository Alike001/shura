// Package modpolicy is a throwaway spike: can a moderation policy declared in
// this realm be injected into boards2 as a boards.Permissions implementation,
// hold moderation actions, and release them after community approval?
package modpolicy

import (
	"strconv"

	"gno.land/p/gnoland/boards/exts/permissions/v0"
	"gno.land/p/gnoland/boards/v0"
	"gno.land/p/nt/avl/v0"
	boards2 "gno.land/r/gnoland/boards2/v0"
)

type pending struct {
	id        int
	perm      boards.Permission
	key       string
	cb        func()
	approvals *avl.Tree // address -> true
	done      bool
}

// Policy wraps the default boards permissions for roles and intercepts
// moderation permissions (thread flag).
type Policy struct {
	inner     *permissions.Permissions
	threshold int
	mode      string // "deferred" (E1) or "preapproved" (E2)
	queue     *avl.Tree // id -> *pending
	approved  *avl.Tree // key -> true (E2)
	seq       int
}

var policies avl.Tree // name -> *Policy

// NewPolicy is a crossing function so the Policy object is allocated (and owned) by this realm.
func NewPolicy(cur realm, name string, owner address, mode string, threshold int) *Policy {
	inner := permissions.New(permissions.UseSingleUserRole(), permissions.WithSuperRole(boards2.RoleOwner))
	inner.AddRole(boards2.RoleModerator, boards2.PermissionThreadFlag, boards2.PermissionThreadCreate)
	inner.SetUserRoles(owner, boards2.RoleOwner)
	p := &Policy{inner: inner, threshold: threshold, mode: mode, queue: avl.NewTree(), approved: avl.NewTree()}
	policies.Set(name, p)
	return p
}

// AddModerator is a direct call to this realm.
func AddModerator(cur realm, name string, m address) {
	mustGet(name).inner.SetUserRoles(m, boards2.RoleModerator)
}

func mustGet(name string) *Policy {
	v := policies.Get(name)
	if v == nil {
		panic("no policy " + name)
	}
	return v.(*Policy)
}

func keyOf(perm boards.Permission, args boards.Args) string {
	// args for thread flag: {caller, boardID, threadID, reason}; key on board+thread
	return strconv.Itoa(int(perm)) + ":" + args[1].(boards.ID).String() + ":" + args[2].(boards.ID).String()
}

// --- boards.Permissions interface ---

func (p *Policy) HasRole(a address, r boards.Role) bool        { return p.inner.HasRole(a, r) }
func (p *Policy) HasPermission(a address, perm boards.Permission) bool {
	return p.inner.HasPermission(a, perm)
}
func (p *Policy) SetUserRoles(a address, roles ...boards.Role) { p.inner.SetUserRoles(a, roles...) }
func (p *Policy) RemoveUser(a address) bool                    { return p.inner.RemoveUser(a) }
func (p *Policy) HasUser(a address) bool                       { return p.inner.HasUser(a) }
func (p *Policy) UsersCount() int                              { return p.inner.UsersCount() }
func (p *Policy) IterateUsers(start, count int, fn boards.UsersIterFn) bool {
	return p.inner.IterateUsers(start, count, fn)
}

func (p *Policy) WithPermission(user address, perm boards.Permission, args boards.Args, cb func()) {
	if perm != boards2.PermissionThreadFlag {
		p.inner.WithPermission(user, perm, args, cb)
		return
	}
	if !p.inner.HasPermission(user, perm) {
		panic("unauthorized")
	}
	key := keyOf(perm, args)
	if p.mode == "preapproved" {
		if p.approved.Has(key) {
			println("E2: action pre-approved, running boards2 callback now")
			cb()
			return
		}
		panic("E2: action not approved yet: " + key)
	}
	// E1: hold the action; store boards2's callback in this realm's state.
	p.seq++
	pd := &pending{id: p.seq, perm: perm, key: key, cb: cb, approvals: avl.NewTree()}
	pd.approvals.Set(user.String(), true)
	p.queue.Set(strconv.Itoa(pd.id), pd)
	println("E1: held action", pd.id, "approvals", pd.approvals.Size(), "/", p.threshold)
}

// Approve is a direct (crossing) call to this realm by a moderator.
func Approve(cur realm, name string, id int) {
	p := mustGet(name)
	caller := cur.Previous().Address()
	if !p.inner.HasPermission(caller, boards2.PermissionThreadFlag) {
		panic("not a moderator")
	}
	v := p.queue.Get(strconv.Itoa(id))
	if v == nil {
		panic("no such action")
	}
	pd := v.(*pending)
	if pd.done {
		panic("already executed")
	}
	pd.approvals.Set(caller.String(), true)
	println("E1: approvals", pd.approvals.Size(), "/", p.threshold)
	if pd.approvals.Size() >= p.threshold {
		pd.done = true
		println("E1: threshold reached, executing stored boards2 callback")
		pd.cb()
	}
}

// PreApprove (E2): moderators vote here first; once threshold is reached the key is approved.
func PreApprove(cur realm, name string, boardID, threadID boards.ID) {
	p := mustGet(name)
	caller := cur.Previous().Address()
	if !p.inner.HasPermission(caller, boards2.PermissionThreadFlag) {
		panic("not a moderator")
	}
	key := keyOf(boards2.PermissionThreadFlag, boards.Args{caller, boardID, threadID, ""})
	votesKey := "votes:" + key
	var votes *avl.Tree
	if v := p.queue.Get(votesKey); v != nil {
		votes = v.(*avl.Tree)
	} else {
		votes = avl.NewTree()
		p.queue.Set(votesKey, votes)
	}
	votes.Set(caller.String(), true)
	if votes.Size() >= p.threshold {
		p.approved.Set(key, true)
	}
	println("E2: votes", votes.Size(), "/", p.threshold, "approved:", p.approved.Has(key))
}

func Render(path string) string { return "# modpolicy spike" }
