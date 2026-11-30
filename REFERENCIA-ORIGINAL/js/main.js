document.addEventListener("DOMContentLoaded", () => {

(() => {
  const header = document.querySelector('.site-head');
  const menu = header.querySelector('button');
  const links = document.getElementById('site-links');
  const main = document.getElementById('group-main');
  const footer = document.getElementById('contatos');
  const brandPages = Array.from(document.querySelectorAll('.brand-home'));
  const video = document.querySelector('.home-video');
  let videoURL;
  let lastY = 0;

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    links.inert = !open;
  }

  menu.addEventListener('click', () => setMenu(links.inert));
  links.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-menu')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !links.inert) {
      setMenu(false);
      menu.focus();
    }
  });

  function updateHeader() {
    const y = Math.max(0, window.scrollY);
    if (y < 24) header.dataset.state = 'top';
    else if (Math.abs(y - lastY) < 6) return;
    else if (y < lastY || y < 90) header.dataset.state = 'compact';
    else {
      header.dataset.state = 'away';
      setMenu(false);
    }
    lastY = y;
  }

  function updateRoute() {
    const destination = location.hash.slice(1);
    const active = brandPages.find(page => page.id === destination);
    const returning = main.hidden && !active;
    for (const page of brandPages) page.hidden = page !== active;
    header.hidden = main.hidden = footer.hidden = Boolean(active);
    if (active || returning) {
      window.scrollTo(0, 0);
      if (active) active.querySelector('h1').focus({preventScroll:true});
      else header.querySelector('.site-logo').focus({preventScroll:true});
    }
    updateHeader();
  }

  window.addEventListener('scroll', updateHeader, {passive:true});
  window.addEventListener('hashchange', updateRoute);
  document.getElementById('home-video-input').addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = URL.createObjectURL(file);
    video.src = videoURL;
    video.hidden = false;
    if (document.documentElement.dataset.motion !== "reduced") video.play().catch(() => {});
  });
  video.addEventListener('error', () => { video.hidden = true; });
  updateRoute();
})();


});
;

const track = document.querySelector('.track');
const stage = document.querySelector('.stage');
const arm = document.querySelector('.arm');
const vinylTrack = document.querySelector('.vinyl-track');
const vinylStage = document.querySelector('.vinyl-stage');
const vinylRoll = document.querySelector('.vinyl-roll');
const clamp = n => Math.max(0, Math.min(1, n));

function renderVinyl() {
  const rect = vinylTrack.getBoundingClientRect();
  const progress = clamp(-rect.top / Math.max(1, rect.height - vinylStage.clientHeight));
  const width = vinylStage.clientWidth;
  const rollWidth = vinylRoll.offsetWidth;
  const entrance = clamp(progress / .10);
  const sweep = clamp((progress - .10) / .74);
  const exit = clamp((progress - .84) / .16);
  const edge = sweep * width;
  const rollX = edge - rollWidth * .36 + exit * rollWidth * .43;
  const trailingGap = Math.min(56, width * .06);
  const reveal = Math.max(0, Math.min(width, edge - trailingGap + exit * rollWidth * .43));
  vinylStage.style.setProperty('--vinyl-reveal', reveal + 'px');
  vinylStage.style.setProperty('--roll-x', rollX + 'px');
  vinylStage.style.setProperty('--roll-y', ((1 - entrance) * vinylStage.clientHeight * .24) + 'px');
  vinylStage.style.setProperty('--roll-scale', 1 + (1 - entrance) * .12);
  vinylStage.style.setProperty('--roll-opacity', entrance);
  vinylStage.style.setProperty('--progress', progress);
}

const cutTrack = document.querySelector('.cut-track');
const cutStage = document.querySelector('.cut-stage');
const knife = document.querySelector('.cut-knife');
const filmUpper = document.querySelector('.film-upper');
const filmLower = document.querySelector('.film-lower');
const filmCover = document.querySelector('.film-cover');
const cutScore = document.querySelector('.cut-score');
const tearProfile = [0,.28,-.46,.12,.51,-.24,.39,-.55];
const seam = Array.from({length:81}, (_, index) => {
  const x = 100 - index * 1.25;
  return [x, 100 - x + tearProfile[index % tearProfile.length]];
});
const cutLine = 'M' + seam.map(point => point.join(',')).join('L');
filmUpper.setAttribute('d', cutLine + 'L0,-2L100,-2Z');
filmLower.setAttribute('d', cutLine + 'L0,102L100,102Z');
const upwardSeam = [...seam].reverse();

function renderCut() {
  const rect = cutTrack.getBoundingClientRect();
  const progress = clamp(-rect.top / Math.max(1, rect.height - cutStage.clientHeight));
  const cut = clamp((progress - .13) / .43);
  const entrance = clamp(progress / .13);
  const exit = clamp((progress - .56) / .14);
  const opening = clamp((progress - .62) / .27);
  const title = clamp((progress - .86) / .14);
  const gap = opening * 104;
  const seamProgress = cut * (upwardSeam.length - 1);
  const seamIndex = Math.floor(seamProgress);
  const current = upwardSeam[seamIndex];
  const next = upwardSeam[Math.min(seamIndex + 1, upwardSeam.length - 1)];
  const fraction = seamProgress - seamIndex;
  const tip = current.map((value, index) => value + (next[index] - value) * fraction);
  const overshoot = ((1 - entrance) - exit) * .12;
  const tipX = (tip[0] / 100 - overshoot) * cutStage.clientWidth;
  const tipY = (tip[1] / 100 + overshoot) * cutStage.clientHeight;

  cutStage.style.setProperty('--knife-x', (tipX - knife.offsetWidth * .116) + 'px');
  cutStage.style.setProperty('--knife-y', (tipY - knife.offsetHeight * .896) + 'px');
  cutStage.style.setProperty('--knife-opacity', entrance * (1 - exit));
  cutStage.style.setProperty('--cut-copy', title);
  cutStage.style.setProperty('--cut-copy-y', (16 * (1 - title)) + 'px');
  cutStage.style.setProperty('--progress', progress);
  filmCover.style.visibility = opening === 0 ? 'visible' : 'hidden';
  filmUpper.setAttribute('transform', 'translate(0 ' + -gap + ')');
  filmLower.setAttribute('transform', 'translate(0 ' + gap + ')');
  const scored = [...upwardSeam.slice(0, seamIndex + 1), tip];
  cutScore.setAttribute('d', cut === 0 ? '' : 'M' + scored.map(point => point.join(',')).join('L'));
  cutScore.style.opacity = 1 - clamp(opening * 12);
}

const roadTrack = document.querySelector('.road-track');
const roadStage = document.querySelector('.road-stage');
const roadItems = [...roadStage.querySelectorAll('.road-intro, .road-stat')];
const roadOpening = roadStage.querySelector('.road-opening');
const roadServicesTitle = roadStage.querySelector('.road-services-title');
const roadServiceList = roadStage.querySelector('.road-service-list');
const roadBlackBand = roadStage.querySelector('.road-black-band');
const roadArrival = roadStage.querySelector('.road-arrival');
const roadSpeedValue = roadStage.querySelector('.road-speed-value');
const pageFooter = document.querySelector('footer');

const roadLane = roadStage.querySelector('.road-lane');
const roadProfile = roadLane.querySelector('.road-car-profile');
roadProfile.parentElement.style.setProperty('--profile-image', 'url("' + roadProfile.src + '")');
const roadMap = roadStage.querySelector('.road-map');
const roadShoulder = roadStage.querySelector('.road-shoulder');
const roadAsphalt = roadStage.querySelector('.road-asphalt');
const roadStripe = roadStage.querySelector('.road-stripe');
const oppositeStripe = roadStage.querySelector('.road-stripe-opposite');
const roadBranch = roadStage.querySelector('.road-branch');
const roadWorld = roadStage.querySelector('.road-world');
const roadRoute = roadStage.querySelector('.road-route');
let roadSize = '';
let routeLength = 0;
let entryLength = 0;
let cruiseLength = 0;
let descentEndLength = 0;
let parkedProgress = 0;
let parkedTarget = 0;
let parkedFrame = 0;
let parkedFrameTime = 0;
let scrollSpeed = 0;
let scrollSpeedTarget = 0;
let scrollDirection = 1;
let wheelRotation = 0;
let lastScrollY = window.scrollY;
let lastScrollTime = performance.now();
let lastScrollEventTime = 0;
let speedFrame = 0;
let speedFrameTime = 0;
const counter = roadStage.querySelector('.road-counter-value');

const projectTotal = 23777;
const formatProjects = new Intl.NumberFormat('pt-BR');
const counterReels = new Map();
let roadCounterFrame = 0;
let roadCounterState = 'idle';
let roadCounterStarted = 0;

function renderCounterDigits(value, animate = true) {
  const formatted = formatProjects.format(value);
  const children = [];
  let place = 0;
  for (let index = formatted.length - 1; index >= 0; index--) {
    const char = formatted[index];
    if (char >= '0' && char <= '9') {
      const digit = Number(char);
      let cell = counterReels.get(place);
      if (!cell) {
        cell = document.createElement('span');
        cell.className = 'road-counter-digit';
        const reel = document.createElement('span');
        reel.className = 'road-counter-reel';
        reel.append(...Array.from({length:40}, (_, row) => {
          const number = document.createElement('span');
          number.textContent = String(row % 10);
          return number;
        }));
        cell.append(reel);
        cell.dataset.digit = String(digit);
        cell.dataset.offset = String(10 + digit);
        reel.style.transition = 'none';
        reel.style.setProperty('--digit-offset', 10 + digit);
        counterReels.set(place, cell);
      } else {
        const oldDigit = Number(cell.dataset.digit);
        let offset = Number(cell.dataset.offset);
        const reel = cell.firstElementChild;
        if (animate) {
          if (digit !== oldDigit) offset += (digit - oldDigit + 10) % 10;
          if (offset > 24) {
            offset = 10 + digit;
            reel.style.transition = 'none';
            reel.style.setProperty('--digit-offset', offset);
            reel.offsetHeight;
            reel.style.transition = '';
          } else {
            reel.style.setProperty('--digit-offset', offset);
          }
        } else {
          offset = 10 + digit;
          reel.style.transition = 'none';
          reel.style.setProperty('--digit-offset', offset);
          reel.offsetHeight;
          reel.style.transition = '';
        }
        cell.dataset.digit = String(digit);
        cell.dataset.offset = String(offset);
      }
      children.unshift(cell);
      place++;
    } else {
      children.unshift(document.createTextNode(char));
    }
  }
  counter.replaceChildren(...children);
}

function renderCounter(progress) {
  if (document.documentElement.dataset.motion === "reduced") {
    cancelAnimationFrame(roadCounterFrame);
    roadCounterState = 'done';
    renderCounterDigits(projectTotal, false);
    return;
  }
  if (progress < .82) {
    cancelAnimationFrame(roadCounterFrame);
    roadCounterFrame = 0;
    roadCounterState = 'idle';
    renderCounterDigits(1, false);
    return;
  }
  if (roadCounterState !== 'idle') return;
  roadCounterState = 'running';
  roadCounterStarted = performance.now();
  renderCounterDigits(1, false);
  function tick(now) {
    const elapsed = clamp((now - roadCounterStarted) / 2400);
    const eased = 1 - Math.pow(1 - elapsed, 4);
    renderCounterDigits(1 + Math.floor(eased * (projectTotal - 1)));
    schedule();
    if (elapsed < 1) roadCounterFrame = requestAnimationFrame(tick);
    else {
      roadCounterState = 'done';
      roadCounterFrame = 0;
      renderCounterDigits(projectTotal);
      schedule();
    }
  }
  roadCounterFrame = requestAnimationFrame(tick);
}

function pathDistanceAt(axis, target, maxLength) {
  let low = 0;
  let high = maxLength;
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2;
    if (roadRoute.getPointAtLength(middle)[axis] < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function tickParkedProgress(now) {
  const delta = parkedFrameTime ? Math.min(64, now - parkedFrameTime) : 16;
  parkedFrameTime = now;
  const blend = 1 - Math.exp(-delta / 260);
  parkedProgress += (parkedTarget - parkedProgress) * blend;
  if (Math.abs(parkedTarget - parkedProgress) < .002) parkedProgress = parkedTarget;
  schedule();
  if (parkedProgress === parkedTarget) {
    parkedFrame = 0;
    parkedFrameTime = 0;
  } else {
    parkedFrame = requestAnimationFrame(tickParkedProgress);
  }
}

function updateParkedProgress(progress) {
  if (document.documentElement.dataset.motion === "reduced") {
    parkedTarget = progress >= .90 ? 1 : 0;
    parkedProgress = parkedTarget;
    return parkedProgress;
  }
  parkedTarget = progress >= .90 && roadCounterState === 'done' ? clamp((progress - .90) / .10) : 0;
  if (!parkedFrame && Math.abs(parkedTarget - parkedProgress) >= .002) {
    parkedFrameTime = 0;
    parkedFrame = requestAnimationFrame(tickParkedProgress);
  }
  return parkedProgress;
}

function renderRoad() {
  const rect = roadTrack.getBoundingClientRect();
  const progress = clamp(-rect.top / Math.max(1, rect.height - roadStage.clientHeight));
  const motion = document.documentElement.dataset.motion === "reduced" ? 1 : progress;
  const width = Math.max(1, roadLane.clientWidth);
  const height = Math.max(1, roadLane.clientHeight);
  const roadWidth = Math.min(width * .22, height * .29);
  const size = width + 'x' + height;
  if (size !== roadSize) {
    roadSize = size;
    const right = width * .84;
    const top = height * .18;
    const turnX = width * .56;
    const turnY = height * .48;
    const verticalEnd = height * 3.35;
    const approach = 'M' + -roadWidth + ',' + top + 'H' + turnX;
    const branch = 'M' + turnX + ',' + top +
      'C' + width * .75 + ',' + top + ' ' + width * .79 + ',' + height * .38 +
      ' ' + width * .96 + ',' + height * .38 + 'H' + (width + roadWidth);
    const route = approach + 'C' + width * .73 + ',' + top +
      ' ' + right + ',' + height * .34 + ' ' + right + ',' + turnY +
      'V' + (verticalEnd + height * 2);
    roadMap.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    roadRoute.setAttribute('d', route);
    for (const line of [roadShoulder, roadAsphalt]) line.setAttribute('d', route + branch);
    roadBranch.setAttribute('d', branch);
    const laneOffset = roadWidth / 6;
    for (const [stripe, side] of [[roadStripe, 1], [oppositeStripe, -1]]) {
      const markings = [roadRoute, roadBranch].map(path => {
        const length = path.getTotalLength();
        const steps = Math.max(1, Math.ceil(length / 12));
        const points = Array.from({length: steps + 1}, (_, index) => {
          const distance = length * index / steps;
          const point = path.getPointAtLength(distance);
          const before = path.getPointAtLength(Math.max(0, distance - 4));
          const after = path.getPointAtLength(Math.min(length, distance + 4));
          const dx = after.x - before.x;
          const dy = after.y - before.y;
          const tangent = Math.hypot(dx, dy) || 1;
          const x = point.x - side * laneOffset * dy / tangent;
          const y = point.y + side * laneOffset * dx / tangent;
          return x.toFixed(2) + ',' + y.toFixed(2);
        });
        return 'M' + points.join('L');
      });
      stripe.setAttribute('d', markings.join(''));
    }
    roadShoulder.setAttribute('stroke-width', roadWidth + 4);
    roadAsphalt.setAttribute('stroke-width', roadWidth);
    routeLength = roadRoute.getTotalLength();
    entryLength = pathDistanceAt('y', height * .53, routeLength);
    cruiseLength = pathDistanceAt('x', width * .34, routeLength);
    descentEndLength = pathDistanceAt('y', verticalEnd, routeLength);
  }

  renderCounter(progress);
  const arrivalProgress = updateParkedProgress(progress);
  const entryProgress = clamp((motion - .02) / .14);
  const curveProgress = clamp((motion - .515) / .085);
  const descentProgress = clamp((motion - .60) / .30);
  const driveOut = clamp(arrivalProgress / .38);
  const startOffset = roadWidth + width * .05;
  const distance = startOffset + (cruiseLength - startOffset) * entryProgress +
    (entryLength - cruiseLength) * curveProgress +
    (descentEndLength - entryLength) * descentProgress + height * .88 * driveOut;
  const car = roadRoute.getPointAtLength(distance);
  const before = roadRoute.getPointAtLength(Math.max(0, distance - 8));
  const after = roadRoute.getPointAtLength(Math.min(routeLength, distance + 8));
  const cameraY = Math.max(0, car.y - height * (.53 + .88 * driveOut));
  const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI + 90;
  const viewBlend = clamp((motion - .40) / .09);
  const ease = value => value * value * (3 - 2 * value);
  const closeUp = ease(viewBlend) * (1 - ease(clamp((motion - .49) / .10)));
  const zoom = 1 + closeUp * .82;
  const cameraXOffset = car.x * (1 - zoom) + closeUp * (width * .47 - car.x);
  const roadY = car.y - cameraY;
  const cameraYOffset = roadY - car.y * zoom + closeUp * (height * .48 - roadY);
  const facadeEntry = clamp((arrivalProgress - .38) / .29);
  const carEntry = clamp((arrivalProgress - .67) / .33);
  const sideView = viewBlend < .22;
  const topView = viewBlend >= .56;
  const profileOpacity = sideView ? clamp((motion - .02) / .04) : 0;
  const topOpacity = topView ? 1 : 0;
  const bandProgress = clamp((motion - .02) / .18);
  const bandEase = 1 - Math.pow(1 - bandProgress, 3);
  const roadCarY = car.y * zoom + cameraYOffset;
  const morph = ease(viewBlend);
  const projectedRoadWidth = roadWidth * zoom;
  const straightCenter = height * .18 * zoom + cameraYOffset;
  const initialBandTop = height * (1 - .57 * bandEase);
  const bandTop = initialBandTop + (straightCenter - projectedRoadWidth / 2 - initialBandTop) * morph;
  const bandBottom = height + (straightCenter + projectedRoadWidth / 2 - height) * morph;
  // Compensate for the visible gap between the tire silhouette and the asphalt.
  const tireContactOffset = sideView ? roadProfile.offsetHeight * zoom * .055 : 0;
  const profileContact = bandTop - roadProfile.offsetHeight * zoom * .5 + tireContactOffset;
  const junctionReveal = ease(clamp((motion - .49) / .065));
  const seamX = width * (1 - junctionReveal);
  const markings = ease(clamp((viewBlend - .18) / .65));
  const openingProgress = clamp((motion - .20) / .14);
  const openingFadeIn = clamp((motion - .20) / .04);
  const openingFadeOut = 1 - clamp((motion - .30) / .05);
  const servicesTitleProgress = clamp((motion - .14) / .30);
  const servicesTitleFade = clamp((motion - .14) / .04) * (1 - clamp((motion - .38) / .06));
  const servicesListProgress = clamp((motion - .30) / .15);
  const servicesListFade = clamp((motion - .30) / .035) * (1 - clamp((motion - .42) / .06));
  const copyRiseProgress = clamp((motion - .60) / .28);
  roadWorld.setAttribute('transform', 'translate(' + cameraXOffset + ' ' + cameraYOffset + ') scale(' + zoom + ')');
  roadStage.style.setProperty('--car-top', (profileContact + (roadCarY - profileContact) * morph) + 'px');
  roadStage.style.setProperty('--car-left', (car.x * zoom + cameraXOffset) + 'px');
  roadStage.style.setProperty('--car-scale', zoom);
  roadStage.style.setProperty('--car-angle', angle + 'deg');
  roadStage.style.setProperty('--profile-angle', (angle - 90) + 'deg');
  roadStage.style.setProperty('--profile-opacity', profileOpacity);
  roadStage.style.setProperty('--top-opacity', topOpacity);
  roadStage.style.setProperty('--mid-opacity', !sideView && !topView ? 1 : 0);
  roadStage.style.setProperty('--mid-width', (90 - viewBlend * 55) + '%');
  roadStage.style.setProperty('--top-width', (22 + (1 - viewBlend) * 25) + '%');
  roadStage.style.setProperty('--wheel-angle', wheelRotation + 'deg');
  roadStage.style.setProperty('--road-visibility', junctionReveal > 0 ? 'visible' : 'hidden');
  roadStage.style.setProperty('--road-clip-left', seamX + 'px');
  roadBlackBand.style.setProperty('--band-top', bandTop + 'px');
  roadBlackBand.style.setProperty('--band-height', Math.max(0, bandBottom - bandTop) + 'px');
  roadBlackBand.style.setProperty('--band-right-cut', (width - seamX) + 'px');
  roadBlackBand.style.setProperty('--band-mark-offset', (projectedRoadWidth * morph / 6) + 'px');
  roadBlackBand.style.setProperty('--band-dash', (22 * zoom) + 'px');
  roadBlackBand.style.setProperty('--band-dash-period', (54 * zoom) + 'px');
  roadBlackBand.style.setProperty('--markings-opacity', markings);
  roadOpening.style.setProperty('--opening-x', ((1 - openingProgress) * width * .78) + 'px');
  roadOpening.style.setProperty('--opening-opacity', openingFadeIn * openingFadeOut);
  roadServicesTitle.style.setProperty('--services-title-x', ((.95 - servicesTitleProgress * 2.05) * width) + 'px');
  roadServicesTitle.style.setProperty('--services-title-opacity', servicesTitleFade);
  roadServiceList.style.setProperty('--services-list-opacity', servicesListFade);
  roadServiceList.style.setProperty('--services-list-y', ((1 - servicesListProgress) * 48) + 'px');
  roadServiceList.style.setProperty('--services-list-x', ((.82 - servicesListProgress * 1.55) * width) + 'px');
  roadStage.style.setProperty('--copy-opacity', clamp(copyRiseProgress / .18) * (1 - clamp(arrivalProgress / .18)));
  roadStage.style.setProperty('--copy-rise', ((1 - copyRiseProgress) * 94 - copyRiseProgress * 22) + 'px');
  roadArrival.style.setProperty('--arrival-visible', facadeEntry > 0 ? 1 : 0);
  roadArrival.style.clipPath = 'inset(0 ' + (100 * (1 - facadeEntry)) + '% 0 0)';
  roadArrival.style.setProperty('--facade-x', (-100 * (1 - facadeEntry)) + '%');
  roadArrival.style.setProperty('--facade-blur', (9 * (1 - facadeEntry)) + 'px');
  roadArrival.style.setProperty('--arrival-car-left', (42.5 + 61.5 * Math.pow(1 - carEntry, 3)) + '%');

  roadItems.forEach((item, index) => {
    const appear = clamp((copyRiseProgress - [.00,.18,.36][index]) / .48);
    item.style.setProperty('--appear', appear);
    item.style.setProperty('--rise', (28 * (1 - appear)) + 'px');
  });
  const parked = arrivalProgress >= .998;
  const stopped = scrollSpeed < .6 && scrollSpeedTarget < .1;
  roadStage.style.setProperty('--speedometer-opacity', parked && stopped ? 0 : 1);
  pageFooter.style.setProperty('--footer-opacity', parked && stopped ? 1 : 0);
}

function render() {
  renderRoad();
  renderCut();
  renderVinyl();
  const rect = track.getBoundingClientRect();
  const progress = clamp(-rect.top / Math.max(1, rect.height - stage.clientHeight));
  const width = stage.clientWidth;
  const blade = arm.offsetWidth * .965;
  const sweep = clamp((progress - .07) / .78);
  const edge = sweep * width;
  const exit = clamp((progress - .85) / .15);
  const entrance = clamp(progress / .07);
  stage.style.setProperty('--edge', edge + 'px');
  stage.style.setProperty('--arm-x', (edge - blade - (1 - entrance) * 35 + exit * width * .08) + 'px');
  stage.style.setProperty('--drop', (exit * stage.clientHeight * .65) + 'px');
  stage.style.setProperty('--arm-opacity', entrance * (1 - exit));
  stage.style.setProperty('--progress', progress);
}

let frame = 0;
function schedule() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    render();
  });
}
function animateRoadSpeed(now) {
  const delta = speedFrameTime ? Math.min(50, now - speedFrameTime) : 16;
  speedFrameTime = now;
  if (now - lastScrollEventTime > 110) scrollSpeedTarget = 0;
  const easing = 1 - Math.exp(-delta / (scrollSpeedTarget > scrollSpeed ? 90 : 135));
  scrollSpeed += (scrollSpeedTarget - scrollSpeed) * easing;
  if (scrollSpeed < .45 && scrollSpeedTarget === 0) scrollSpeed = 0;
  roadSpeedValue.textContent = String(Math.round(scrollSpeed)).padStart(2, '0');
  const rect = roadTrack.getBoundingClientRect();
  if (rect.bottom > 0 && rect.top < window.innerHeight) {
    wheelRotation += scrollDirection * scrollSpeed * delta * .018;
  }
  roadStage.style.setProperty('--wheel-angle', wheelRotation + 'deg');
  schedule();
  if (scrollSpeed > .12 || scrollSpeedTarget > .12) {
    speedFrame = requestAnimationFrame(animateRoadSpeed);
  } else {
    speedFrame = 0;
    speedFrameTime = 0;
  }
}

function onScroll() {
  const now = performance.now();
  const y = window.scrollY;
  const elapsed = Math.max(16, now - lastScrollTime);
  const delta = y - lastScrollY;
  if (delta) scrollDirection = Math.sign(delta);
  const rect = roadTrack.getBoundingClientRect();
  const active = rect.bottom > 0 && rect.top < window.innerHeight;
  scrollSpeedTarget = active ? Math.min(99, Math.abs(delta) / elapsed * 24) : 0;
  lastScrollY = y;
  lastScrollTime = now;
  lastScrollEventTime = now;
  if (!speedFrame && (scrollSpeedTarget > .12 || scrollSpeed > .12)) {
    speedFrameTime = 0;
    speedFrame = requestAnimationFrame(animateRoadSpeed);
  }
  schedule();
}

window.addEventListener('scroll', onScroll, {passive:true});
window.addEventListener('resize', schedule);
document.addEventListener("pro-motion-change", schedule);
arm.addEventListener('load', schedule);
vinylRoll.addEventListener('load', schedule);
knife.addEventListener('load', schedule);
render();

for (const picker of document.querySelectorAll('input[data-target]')) {
  const img = document.getElementById(picker.dataset.target);
  let activeUrl;
  picker.addEventListener('change', () => {
    const file = picker.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      if (picker.files[0] !== file) {
        URL.revokeObjectURL(url);
        return;
      }
      if (activeUrl) URL.revokeObjectURL(activeUrl);
      activeUrl = url;
      img.src = url;
      img.hidden = false;
      const placeholder = img.parentElement.querySelector('.photo span');
      if (placeholder) placeholder.hidden = true;
      picker.setCustomValidity('');
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      picker.setCustomValidity('Escolha uma imagem que o navegador consiga abrir.');
      picker.reportValidity();
    };
    probe.src = url;
  });
}

;
document.addEventListener('DOMContentLoaded',()=>{const bg=document.querySelector('.portfolio-bg');const imgs=["assets/foto-37.webp", "assets/foto-7.webp", "assets/foto-2.webp", "assets/foto-8.webp", "assets/foto-18.webp", "assets/foto-16.webp", "assets/foto-0.webp", "assets/foto-44.webp"];let i=0;function next(){bg.style.backgroundImage='url("'+imgs[i++%imgs.length]+'")'}next();setInterval(next,5250);});
;
document.querySelector('.motion-switch').addEventListener('click', function () {
const full=document.documentElement.dataset.motion!=='full';document.documentElement.dataset.motion=full?'full':'reduced';this.textContent=full?'Animações: ON':'Animações: OFF';this.setAttribute('aria-pressed',String(full));document.dispatchEvent(new Event('pro-motion-change'));
});
