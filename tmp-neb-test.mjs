import * as THREE from "three";
import System, {
  Body, Emitter, Life, Position, Radius, Rate, Span, SpriteRenderer, PointZone, RadialVelocity, Vector3D
} from "three-nebula";

const scene = new THREE.Scene();
function mount() {
  const system = new System();
  const group = new THREE.Group();
  scene.add(group);
  const emitter = new Emitter();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff00ff }));
  emitter
    .setRate(new Rate(new Span(30, 30), new Span(0.01)))
    .addInitializers([
      new Body(sprite),
      new Life(4, 4),
      new Radius(8, 8),
      new Position(new PointZone(0, 0, 0)),
      new RadialVelocity(40, new Vector3D(0, 1, 0), 180),
    ])
    .emit();
  system.addEmitter(emitter);
  system.addRenderer(new SpriteRenderer(group, THREE));
  return { system, group, emitter };
}

const a = mount();
await a.system.update(0.1);
await a.system.update(0.1);
console.log("after spawn", "scene children", scene.children.length, "group children", a.group.children.length, "particles", a.system.getCount());
const positions1 = a.group.children.map(c => c.position.toArray().map(n => +n.toFixed(2)));
await a.system.update(0.2);
const positions2 = a.group.children.map(c => c.position.toArray().map(n => +n.toFixed(2)));
console.log("moved", JSON.stringify(positions1) !== JSON.stringify(positions2), positions1[0], positions2[0]);

// destroy the way the app does
a.system.destroy();
a.group.removeFromParent();
console.log("after release scene", scene.children.length, "group parent", a.group.parent, "group kids", a.group.children.length);

const b = mount();
await b.system.update(0.05);
console.log("second system scene", scene.children.length, "b kids", b.group.children.length, "count", b.system.getCount());
const p0 = b.group.children[0]?.position.clone();
await b.system.update(0.3);
const p1 = b.group.children[0]?.position.clone();
console.log("second moved", p0 && p1 && p0.distanceTo(p1));

// switch without removeFromParent (destroy only)
const c = mount();
await c.system.update(0.2);
const before = c.group.children.length;
c.system.destroy();
console.log("destroy only, kids remain", before, "->", c.group.children.length, "still in scene", c.group.parent === scene);
