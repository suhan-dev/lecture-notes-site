export default (d) => {
  d.view([0, 14], [-0.8, 1.1]);
  const under = (g) => (t) => { const w = Math.sqrt(1 - g * g); return Math.exp(-g * t) * (Math.cos(w * t) + (g / w) * Math.sin(w * t)); };
  const over = (g) => (t) => { const s = Math.sqrt(g * g - 1); return Math.exp(-g * t) * (Math.cosh(s * t) + (g / s) * Math.sinh(s * t)); };
  d.line([0, 0], [14, 0], "b dash").axes("t", "x");
  d.curve(over(3), "a").curve((t) => (1 + t) * Math.exp(-t), "a").curve(under(0.15), "c");
  d.text([2.9, 0.78], { ko: "과감쇠", en: "overdamped" });
  d.text([5.1, -0.12], { ko: "임계 감쇠", en: "critical" });
  d.text([3.9, -0.62], { ko: "미급감쇠", en: "underdamped" }, "tc");
};
