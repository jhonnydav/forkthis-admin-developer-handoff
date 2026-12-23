import test from "node:test";
import assert from "node:assert/strict";
import * as p from "./buildPrompt.ts";
const food = { dish: "Test dish", ingredients: ["chicken"] };

test("every item builds with one of the two angles, right grey, and no brand name", () => {
  for (const r of p.RESTAURANTS) {
    assert.equal(new Set(r.items.map((i) => i.id)).size, r.items.length, `repeated id in ${r.id}`);
    for (const i of r.items) {
      const s = p.buildRestaurantPrompt(r.id, i.id, food);
      assert.equal(+s.includes("Straight-on horizontal") + +s.includes("Top-down bird's-eye"), 1);
      assert.ok(s.includes("#CDCDCD") && s.includes(i.packaging) && !s.includes(r.name), `${r.id}/${i.id}`);
    }
  }
});
test("burgers are horizontal; bowls and plates are overhead", () => {
  assert.equal(p.ANGLE_BY_FOOD.burger, "horizontal");
  assert.equal(p.ANGLE_BY_FOOD.bowl, "overhead");
  assert.equal(p.ANGLE_BY_FOOD.plate, "overhead");
});
test("ingredient list wins over food named in the packaging text", () => {
  const s = p.buildRestaurantPrompt("dairy-queen", "chicken-strip-basket", food);
  assert.ok(s.includes("not in the ingredient list, leave that food out"));
});
test("bad input is refused", () => {
  assert.throws(() => p.buildPrompt({ ...food, foodType: "diagonal" }));
  assert.throws(() => p.buildPrompt({ ...food, foodType: "constructor" }));
  assert.throws(() => p.buildPrompt({ dish: "x", ingredients: [], foodType: "bowl" }));
  assert.throws(() => p.buildRestaurantPrompt("nope", "burger", food));
});
test("a new restaurant is always a draft, and drafts cannot be used", () => {
  const rec = { id: "joes", name: "Joe's", status: "active", items: [{ id: "burger", foodType: "burger", name: "Burger", packaging: "plain white paper", evidence: "needs-photo-check" }] };
  const r = p.parseNewRestaurant(JSON.stringify(rec));
  assert.equal(r.status, "draft");
  assert.throws(() => p.buildRestaurantPrompt("joes", "burger", food, [r]));
  rec.items[0].packaging = "Joe's printed box";
  assert.throws(() => p.parseNewRestaurant(JSON.stringify(rec)));
});
