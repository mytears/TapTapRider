/* Run with: node tap-tap-rider/qa/expansion.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8');
let stored = null;
const math = Object.create(Math);
math.random = () => 0.35;
const scope = {
  window: {}, Math: math, Date,
  localStorage: { getItem: () => stored, setItem: (k, v) => { stored = v; } }
};
vm.createContext(scope);
for (const file of ['achievements.js', 'extras.js', 'model.js']) vm.runInContext(source(file), scope);
const G = scope.window.RiderGame;
const X = scope.window.RiderExtras;

// 1. Dispatch board (3 calls), region sync across all offers, and selection
const s = G.fresh();
s.gender = 'male';
s.count = 3;
s.owned.push('moto');
G.act(s, 'next');
G.advance(s, 6);
assert.equal(s.phase, 'offer');
assert.equal(s.offers.length, 3, 'Should generate 3 calls on dispatch board');
assert.equal(G.selectOffer(s, 1), true);
assert.equal(s.order.id, s.offers[1].id);
G.setRegion(s, '해운대');
for (const offer of s.offers) {
  assert(offer.shop.startsWith('해운대'), 'All board offers must update region name');
  assert(offer.home.startsWith('해운대'), 'All board homes must update region name');
}

// 2. Bundle delivery (2-leg flow)
const b = G.fresh();
b.gender = 'female';
b.count = 5;
b.owned.push('moto');
b.vehicle = 'moto';
b.order.special = 'bundle';
b.order.bundleLeg = 1;
b.order.bundleTotalLegs = 2;
b.order.bundleHomeIndex = 2;
b.order.bundleHome = '성수 하이츠';
b.order.bundleFlat = 502;
b.order.bundleFloor = 5;
b.order.bundleLegDist = 0.4;
b.order.wrong = false;
b.order.mixed = false;
b.phase = 'handoff';
math.random = () => 0.5;
G.act(b, 'deliver');
assert.equal(b.phase, 'toHome', 'Leg 1 handoff must transition to leg 2 toHome');
assert.equal(b.order.bundleLeg, 2);
assert.equal(b.order.flat, 502);
assert.equal(b.bundleLegJustFinished, true);
b.phase = 'handoff';
G.act(b, 'deliver', 'match');
assert.equal(b.phase, 'result');
assert(b.order.review && b.order.review.text.length > 5, 'Should produce customer review');

// 3. Customer request tip & witty review
const r = G.fresh();
r.gender = 'male';
r.count = 2;
r.order.requestId = 'quiet';
r.order.fare = 3000;
r.order.age = 8;
r.order.wrong = false;
r.order.mixed = false;
r.phase = 'handoff';
G.act(r, 'deliver', 'match');
assert.equal(r.order.requestMatched, true);
assert(r.order.requestTip >= 650, 'Matched request should add extra tip');
assert.equal(r.order.paid, 3000 + r.order.requestTip);
assert(r.order.review.text.includes('노크'), 'Review should reflect quiet knock request');

// 4. Road bonus events (spawn + claim)
const ev = G.fresh();
ev.gender = 'male';
ev.count = 2;
G.start(ev);
ev.progress = 0.4;
math.random = () => 0.1; // ensures spawn & greenlight/tipcoin roll
G.advance(ev, 0.1);
assert(ev.roadEvent, 'Road event should spawn during travel');
const evRes = G.claimRoadEvent(ev);
assert(evRes && evRes.text.length > 0, 'Claiming road event should return reward info');
assert.equal(ev.roadEvent, null, 'Road event clears once claimed');

// 5. Convenience perks (autoPickup skips normal, stops on mismatch; elevatorPass; smartDoor; toggle OFF)
const pk = G.fresh();
pk.gender = 'male';
pk.money = 200000;
assert(G.buyPerk(pk, 'autoPickup').includes('구매 완료'));
assert(G.buyPerk(pk, 'elevatorPass').includes('구매 완료'));
assert(G.buyPerk(pk, 'smartDoor').includes('구매 완료'));
pk.phase = 'shopArrive';
G.advance(pk, 0.4);
assert.equal(pk.phase, 'waiting', 'autoPickup auto-enters shop');
pk.order.mixed = true;
pk.phase = 'mismatch';
G.advance(pk, 1.0);
assert.equal(pk.phase, 'mismatch', 'autoPickup MUST NOT skip mismatch so player can exchange');
pk.order.mixed = false;
pk.phase = 'pickup';
G.advance(pk, 0.4);
assert.equal(pk.phase, 'loaded');
G.advance(pk, 0.4);
assert.equal(pk.phase, 'toHome', 'autoPickup auto-departs once loaded');
// smartDoor auto-picks correct flat
pk.phase = 'door';
G.advance(pk, 0.6);
assert.equal(pk.phase, 'handoff');
assert.equal(pk.order.wrong, false);
// Toggle OFF stops auto flow
G.buyPerk(pk, 'autoPickup');
assert.equal(pk.perkEnabled.autoPickup, false);
pk.phase = 'shopArrive';
G.advance(pk, 1.0);
assert.equal(pk.phase, 'shopArrive');

// 6. Pets, charms, skins & pet gameplay buffs
const pt = G.fresh();
pt.gender = 'female';
pt.money = 300000;
assert(G.buyPet(pt, 'duck').includes('입양'));
assert.equal(pt.pet, 'duck');
G.start(pt);
G.tap(pt);
assert.equal(pt.fever, 17.5, 'Duck pet gives +25% fever gain per tap');
assert(G.buyPet(pt, 'cat').includes('입양'));
pt.phase = 'offer';
const baseLimit = pt.order.fastLimit;
G.start(pt);
assert.equal(pt.order.fastLimit, baseLimit + 3, 'Cat pet gives +3s fast limit');
assert(G.buyCharm(pt, 'crown').includes('구매'));
assert.equal(pt.charm, 'crown');
assert(G.buySkin(pt, 'sunset').includes('적용'));
assert.equal(pt.skin, 'sunset');

// 7. Rider rank progression
const rk = G.fresh();
assert.equal(X.riderRank(rk).current.id, 'rookie');
rk.count = 50; rk.total = 200000;
assert.equal(X.riderRank(rk).current.id, 'ace');
rk.owned.push('rocket'); rk.total = 550000;
assert.equal(X.riderRank(rk).current.id, 'legend');

// 8. Real-time 7-day attendance (duplicate prevention + scaling + day 7)
const at = G.fresh();
const d1 = new Date('2026-12-01T10:00:00');
const d2 = new Date('2026-12-02T10:00:00');
assert.equal(G.attendanceAvailable(at, d1), true);
const c1 = G.claimAttendance(at, d1);
assert.equal(c1.day, 1);
assert.equal(c1.reward, 2000);
assert.equal(G.attendanceAvailable(at, d1), false);
assert.equal(G.claimAttendance(at, d1), null, 'Cannot claim twice on same day');
const c2 = G.claimAttendance(at, d2);
assert.equal(c2.day, 2);
assert.equal(c2.reward, 3500);

// 9. Delivery agency passive accrual & offline earnings
const ag = G.fresh();
ag.money = 100000;
assert(G.hireHelper(ag, 'walkHelper').includes('채용 완료'));
assert.equal(X.agencyRatePerMin(ag), 180);
G.advance(ag, 60);
assert(ag.agency.vault >= 179, 'Agency vault accumulates during play');
const collected = G.collectAgency(ag);
assert(collected >= 179);
// Simulate 2 hours offline
ag.agency.lastTs = Date.now() - 120 * 60 * 1000;
const offEarned = X.applyOfflineEarnings(ag, Date.now());
assert(offEarned > 0, 'Offline earnings computed after 2 hours');
assert.equal(G.collectOffline(ag), offEarned);

// 10. 2-Minute Rush Hour Time Attack (state isolation + bonus payout + record save)
const rs = G.fresh();
rs.gender = 'male';
rs.regionName = '부천';
rs.money = 1000;
const origOrderId = rs.order.id;
assert.equal(G.startRush(rs), true);
assert(rs.rush && rs.rush.timeLeft === 120);
rs.phase = 'handoff';
rs.order.age = 5;
rs.order.wrong = false;
rs.order.mixed = false;
rs.order.fare = 4000;
G.act(rs, 'deliver');
assert.equal(rs.rush.deliveries, 1);
assert.equal(rs.rush.timeLeft, 123, 'Fast delivery adds +3s in Rush Hour');
const summary = G.finishRush(rs);
assert.equal(summary.isNewRecord, true);
assert.equal(summary.deliveries, 1);
assert.equal(summary.recordBonus, 5000);
assert.equal(rs.order.id, origOrderId, 'Normal order restored cleanly after Rush Hour');
assert.equal(rs.rush, null);
assert(rs.money > 1000 + 5000, 'Rush payout + record bonus paid to main wallet');
assert.equal(rs.rushBest.deliveries, 1);

console.log('Passed ALL expansion QA tests: dispatch board, bundle delivery, customer requests & reviews, road events, convenience perks, pets/cosmetics, rider ranks, 7-day attendance, agency & offline earnings, and 2-minute Rush Hour Time Attack!');
