import type { AtomSite, MatterEntity, StructureModel } from '../domain/types.js';

interface ProjectedAtom extends AtomSite {
  screenX: number;
  screenY: number;
  depth: number;
  drawRadius: number;
}

interface Point3 {
  x: number;
  y: number;
  z: number;
}

const atomPalette: Record<string, string> = {
  H: '#eaf2ff', C: '#68737f', O: '#ef6b6f', Na: '#aa89ff', Si: '#d7b267', Cl: '#70d783', Fe: '#aeb8c6', Ca: '#d7e0e9'
};

export class StructureViewer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private entity: MatterEntity;
  private model: StructureModel | null;
  private animationFrame = 0;
  private observer: ResizeObserver | null = null;
  private width = 1;
  private height = 1;
  private rotationX = -0.28;
  private rotationY = 0.56;
  private scale = 1;
  private autoRotate = true;
  private dragging = false;
  private pointerX = 0;
  private pointerY = 0;
  private lastTime = performance.now();
  private reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  constructor(canvas: HTMLCanvasElement, entity: MatterEntity) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D rendering is unavailable.');
    this.canvas = canvas;
    this.context = context;
    this.entity = entity;
    this.model = entity.structure ?? null;
    this.scale = this.model?.cameraScale ?? 1;
    this.bind();
    this.resize();
    this.animate(performance.now());
  }

  setEntity(entity: MatterEntity): void {
    this.entity = entity;
    this.model = entity.structure ?? null;
    this.scale = this.model?.cameraScale ?? 1;
    this.reset();
  }

  reset(): void {
    this.rotationX = -0.28;
    this.rotationY = 0.56;
    this.scale = this.model?.cameraScale ?? 1;
  }

  toggleAutoRotate(): boolean {
    this.autoRotate = !this.autoRotate;
    return this.autoRotate;
  }

  zoom(delta: number): void {
    this.scale = Math.min(2.2, Math.max(0.45, this.scale + delta));
  }

  destroy(): void {
    cancelAnimationFrame(this.animationFrame);
    this.observer?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  private bind(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.canvas);
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.dragging = true;
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = event.clientX - this.pointerX;
    const dy = event.clientY - this.pointerY;
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.rotationY += dx * 0.008;
    this.rotationX += dy * 0.008;
  };

  private onPointerUp = (event: PointerEvent): void => {
    this.dragging = false;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.zoom(event.deltaY > 0 ? -0.08 : 0.08);
  };

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.max(1, Math.floor(this.width * ratio));
    this.canvas.height = Math.max(1, Math.floor(this.height * ratio));
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private animate = (time: number): void => {
    const delta = Math.min(50, time - this.lastTime);
    this.lastTime = time;
    if (this.autoRotate && !this.dragging && !this.reducedMotion) this.rotationY += delta * 0.00018;
    this.draw(time);
    this.animationFrame = requestAnimationFrame(this.animate);
  };

  private rotate(point: Point3): Point3 {
    const cosY = Math.cos(this.rotationY);
    const sinY = Math.sin(this.rotationY);
    const x1 = point.x * cosY - point.z * sinY;
    const z1 = point.x * sinY + point.z * cosY;
    const cosX = Math.cos(this.rotationX);
    const sinX = Math.sin(this.rotationX);
    return {
      x: x1,
      y: point.y * cosX - z1 * sinX,
      z: point.y * sinX + z1 * cosX
    };
  }

  private project(atom: AtomSite, baseScale: number): ProjectedAtom {
    const point = this.rotate(atom);
    const perspective = 1 / Math.max(0.52, 1 - point.z * 0.055);
    const scale = baseScale * perspective * this.scale;
    return {
      ...atom,
      screenX: this.width / 2 + point.x * scale,
      screenY: this.height / 2 + point.y * scale,
      depth: point.z,
      drawRadius: Math.max(4, (atom.radius ?? 0.8) * scale * 0.28)
    };
  }

  private draw(time: number): void {
    const ctx = this.context;
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawAmbientParticles(time);
    if (this.entity.kind === 'element' || this.entity.kind === 'isotope') {
      this.drawAtomModel(time);
    } else if (this.entity.kind === 'elementary-particle' || this.entity.kind === 'composite-particle') {
      this.drawParticleModel(time);
    } else if (this.model) {
      this.drawStructure(this.model);
    } else {
      this.drawUnknownModel();
    }
  }

  private drawAmbientParticles(time: number): void {
    const ctx = this.context;
    const count = Math.max(14, Math.floor(this.width / 45));
    ctx.save();
    for (let i = 0; i < count; i += 1) {
      const x = ((i * 83.7 + time * 0.002 * (i % 3)) % (this.width + 30)) - 15;
      const y = (i * 47.3) % this.height;
      const alpha = 0.08 + (i % 5) * 0.025;
      ctx.fillStyle = `rgba(144, 188, 229, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, i % 7 === 0 ? 1.4 : 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStructure(model: StructureModel): void {
    const ctx = this.context;
    const baseScale = Math.min(this.width, this.height) * 0.19;
    const projected = model.atoms.map((site) => this.project(site, baseScale));
    const byId = new Map(projected.map((site) => [site.id, site]));

    ctx.save();
    ctx.lineCap = 'round';
    for (const bond of model.bonds) {
      const from = byId.get(bond.from);
      const to = byId.get(bond.to);
      if (!from || !to) continue;
      const gradient = ctx.createLinearGradient(from.screenX, from.screenY, to.screenX, to.screenY);
      gradient.addColorStop(0, 'rgba(177, 199, 221, 0.35)');
      gradient.addColorStop(0.5, 'rgba(226, 237, 249, 0.67)');
      gradient.addColorStop(1, 'rgba(177, 199, 221, 0.35)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = Math.max(2.2, Math.min(7, (from.drawRadius + to.drawRadius) * 0.19));
      ctx.beginPath();
      ctx.moveTo(from.screenX, from.screenY);
      ctx.lineTo(to.screenX, to.screenY);
      ctx.stroke();
      if ((bond.order ?? 1) > 1) {
        ctx.strokeStyle = 'rgba(226, 237, 249, 0.38)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(from.screenX + 4, from.screenY - 3);
        ctx.lineTo(to.screenX + 4, to.screenY - 3);
        ctx.stroke();
      }
    }
    ctx.restore();

    projected.sort((a, b) => a.depth - b.depth);
    for (const site of projected) this.drawSphere(site.screenX, site.screenY, site.drawRadius, site.color ?? atomPalette[site.element] ?? '#8ba0b5', site.label ?? site.element);
  }

  private drawAtomModel(time: number): void {
    const ctx = this.context;
    const atomicNumber = this.entity.atomicNumber ?? this.propertyNumber('atomic-number') ?? 1;
    const shellCounts = distributeElectrons(atomicNumber);
    const maxRadius = Math.min(this.width, this.height) * 0.33;
    const nucleusRadius = Math.min(34, 16 + Math.sqrt(atomicNumber) * 2.2) * this.scale;

    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.rotate(this.rotationX * 0.18);
    shellCounts.forEach((count, shellIndex) => {
      const radius = maxRadius * ((shellIndex + 1) / (shellCounts.length + 0.35)) * this.scale;
      ctx.strokeStyle = `rgba(138, 180, 222, ${0.26 - shellIndex * 0.025})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * (0.38 + shellIndex * 0.035), this.rotationY + shellIndex * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      for (let electron = 0; electron < count; electron += 1) {
        const speed = (0.0005 + shellIndex * 0.00012) * (electron % 2 === 0 ? 1 : -1);
        const angle = (Math.PI * 2 * electron) / count + time * speed;
        const ellipseRotation = this.rotationY + shellIndex * 0.78;
        const ex = Math.cos(angle) * radius;
        const ey = Math.sin(angle) * radius * (0.38 + shellIndex * 0.035);
        const rx = ex * Math.cos(ellipseRotation) - ey * Math.sin(ellipseRotation);
        const ry = ex * Math.sin(ellipseRotation) + ey * Math.cos(ellipseRotation);
        this.drawSphere(rx, ry, 4.1, '#78a9ff', 'e⁻');
      }
    });
    ctx.restore();

    const nucleusColor = this.entity.color || '#ef7b72';
    this.drawSphere(this.width / 2, this.height / 2, nucleusRadius, nucleusColor, this.entity.symbol ?? this.entity.name.slice(0, 2));
    ctx.save();
    ctx.fillStyle = 'rgba(232, 242, 253, 0.76)';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${atomicNumber} proton${atomicNumber === 1 ? '' : 's'} · ${atomicNumber} electron${atomicNumber === 1 ? '' : 's'} in neutral model`, this.width / 2, this.height - 25);
    ctx.restore();
  }

  private drawParticleModel(time: number): void {
    const ctx = this.context;
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const radius = Math.min(this.width, this.height) * 0.13 * this.scale;
    const pulse = this.reducedMotion ? 0 : Math.sin(time * 0.002) * 4;

    ctx.save();
    const glow = ctx.createRadialGradient(centerX, centerY, radius * 0.2, centerX, centerY, radius * 2.1);
    glow.addColorStop(0, hexWithAlpha(this.entity.color, 0.38));
    glow.addColorStop(1, hexWithAlpha(this.entity.color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 2.1 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.drawSphere(centerX, centerY, radius, this.entity.color, this.entity.symbol ?? this.entity.name.slice(0, 1));

    if (this.entity.components.length > 0) {
      const total = this.entity.components.reduce((sum, component) => sum + (typeof component.amount === 'number' ? component.amount : 1), 0);
      let index = 0;
      for (const component of this.entity.components) {
        const amount = typeof component.amount === 'number' ? component.amount : 1;
        for (let i = 0; i < amount; i += 1) {
          const angle = (index / total) * Math.PI * 2 + time * 0.00012;
          const orbit = radius * 0.62;
          const color = component.entityId.includes('up') ? '#ff8d7f' : '#ffd16f';
          this.drawSphere(centerX + Math.cos(angle) * orbit, centerY + Math.sin(angle) * orbit, radius * 0.2, color, component.entityId.includes('up') ? 'u' : 'd');
          index += 1;
        }
      }
    }
  }

  private drawUnknownModel(): void {
    const ctx = this.context;
    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.strokeStyle = 'rgba(132, 166, 201, 0.34)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 75 + i * 18, 26 + i * 7, i * 1.04, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    this.drawSphere(this.width / 2, this.height / 2, 27, this.entity.color, this.entity.symbol ?? '?');
  }

  private drawSphere(x: number, y: number, radius: number, color: string, label: string): void {
    const ctx = this.context;
    const safeRadius = Math.max(2, radius);
    ctx.save();
    ctx.shadowColor = hexWithAlpha(color, 0.42);
    ctx.shadowBlur = Math.min(24, safeRadius * 0.7);
    const gradient = ctx.createRadialGradient(x - safeRadius * 0.34, y - safeRadius * 0.4, safeRadius * 0.08, x, y, safeRadius);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.18, mixWithWhite(color, 0.48));
    gradient.addColorStop(0.57, color);
    gradient.addColorStop(1, mixWithBlack(color, 0.58));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, safeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (safeRadius > 17) {
      ctx.fillStyle = contrastColor(color);
      ctx.font = `700 ${Math.max(9, safeRadius * 0.4)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 4), x, y + 1);
    }
    ctx.restore();
  }

  private propertyNumber(key: string): number | null {
    const value = this.entity.properties.find((property) => property.key === key)?.value;
    return typeof value === 'number' ? value : null;
  }
}

function distributeElectrons(atomicNumber: number): number[] {
  const capacities = [2, 8, 18, 32, 32, 18, 8];
  const shells: number[] = [];
  let remaining = Math.min(atomicNumber, 118);
  for (const capacity of capacities) {
    if (remaining <= 0) break;
    const count = Math.min(capacity, remaining);
    shells.push(count);
    remaining -= count;
  }
  return shells;
}

function hexWithAlpha(color: string, alpha: number): string {
  if (!color.startsWith('#') || (color.length !== 7 && color.length !== 4)) return `rgba(108, 158, 255, ${alpha})`;
  const normalized = color.length === 4
    ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
    : color;
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixWithWhite(color: string, amount: number): string {
  return mix(color, '#ffffff', amount);
}

function mixWithBlack(color: string, amount: number): string {
  return mix(color, '#000000', amount);
}

function mix(a: string, b: string, amount: number): string {
  const parse = (hex: string) => {
    const value = hex.startsWith('#') ? hex.slice(1) : hex;
    const expanded = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
    return [Number.parseInt(expanded.slice(0, 2), 16), Number.parseInt(expanded.slice(2, 4), 16), Number.parseInt(expanded.slice(4, 6), 16)];
  };
  const left = parse(a);
  const right = parse(b);
  return `rgb(${Math.round(left[0]! * (1 - amount) + right[0]! * amount)}, ${Math.round(left[1]! * (1 - amount) + right[1]! * amount)}, ${Math.round(left[2]! * (1 - amount) + right[2]! * amount)})`;
}

function contrastColor(color: string): string {
  const value = color.startsWith('#') ? color.slice(1) : '6c9eff';
  const expanded = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#07111f' : '#eef5ff';
}
