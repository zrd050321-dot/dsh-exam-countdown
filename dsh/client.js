// Browser half of the dsh-exam-countdown plugin: an exam countdown pill
// parked in the viewport's bottom-right corner.
//
// The pill counts down to an exam window the user names themselves: label,
// start date, and an optional end date — whole days only, no time-of-day
// fiddling. States read as one short line each: 「倒计时 考试 19天」 before,
// 「进行中」 across the exam, 「结束 🎉」 after. A slim progress bar fills the
// space between the name and the day count, shrinking as the exam
// approaches (progress = time left since the countdown was created).
//
// The pill's LEFT edge is a drag handle: dragging it stretches or narrows
// the pill while the right edge stays flush with the interface corner, so
// the bar area can be sized to taste. Width persists in localStorage.
//
// Clicking the pill opens a small inline editor that unfolds upward (the
// container is pinned to the corner, so growth extends up, not off-screen).
// Config lives in the browser's localStorage: this plugin has no server
// half to talk to, by design, and the capability scan should come back
// empty.
//
// PLACEMENT — why a standalone root: the composer keeps its own compositor
// layer (a containing block for fixed-position descendants), and the
// `conversation.input.dock` slot only renders inside an OPEN session — on
// the hero/new-session screen `zone` is undefined and the dock is never
// mounted, which is exactly where a countdown is most wanted. So this
// widget does what the host's own floating HUDs do: it renders through an
// independent React root hanging off document.body (createRoot), parked at
// right 0 / bottom 0 above everything the app stacks. The
// conversation.input.dock slot item is kept only as a fallback for hosts
// where react-dom is unavailable.
//
// Hand-written in the same lazy-CJS bundle protocol the other dsh web
// plugins use (window.__ModuleLoader__.load with a factory returning
// cordis-plugin exports), so there is no build step and nothing is imported
// from dsh client packages directly. React is required defensively: a host
// that cannot provide it skips the widget instead of taking the page down.

// The loader guard is belt-and-braces: `immediately: true` bundles are
// evaluated by the loader that defines this global, so it is always there —
// but a warn-and-skip beats an exception in the bundle chain if a future
// host changes that.
if (typeof window !== 'undefined' && window.__ModuleLoader__) {
  window.__ModuleLoader__.load({
    id: 'dsh-exam-countdown',
    factory: (require) => {
      var module = { exports: {} };
      var exports = module.exports;

      // The Plugins page dispatches a bundle's configuration by npm package
      // name; the storage key keeps the same family so one plugin owns one
      // namespace in the browser.
      var PACKAGE_NAME = 'dsh-exam-countdown';
      var STORAGE_KEY = 'dsh-exam-countdown.config';

      // Nothing is assumed about the user's exam: a fresh install shows the
      // editor with empty dates and a generic label until they name their
      // own countdown.
      var DEFAULTS = {
        label: '考试',
        target: '',
        end: '',
        width: 240,
        // Empty means "follow the state": blue normally, orange in the
        // last week, yellow mid-exam, gray after. A saved color pins the
        // dot and the progress bar to it.
        color: '',
        // '' follows the app theme through the dsw alias vars; 'light'
        // forces a white pill, 'dark' a black one.
        skin: '',
        // Glassmorphism: translucent backdrop-blur surfaces instead of
        // solid ones. Off by default; the editor flips it per config.
        glass: false,
      };

      var DAY = 24 * 60 * 60 * 1000;
      var TICK_MS = 30 * 1000;
      var MIN_WIDTH = 150;

      // Two short label sets rather than a locale bundle: the widget has a
      // dozen strings, and a bundle would be more machinery than the thing it
      // labels. The language follows the page, exactly like the modsearch card
      // does.
      var TEXT = {
        en: {
          before: 'Countdown to',
          days: 'd',
          lessThanDay: '<1 day',
          inProgress: 'in progress',
          done: 'done 🎉',
          setTitle: 'Set exam time',
          label: 'Name',
          labelPlaceholder: 'Exam name',
          target: 'Start date',
          end: 'End date (optional)',
          color: 'Color',
          colorAuto: 'Auto',
          settings: 'Countdown settings',
          skin: 'Appearance',
          skinAuto: 'Match app',
          skinLight: 'Light',
          skinDark: 'Dark',
          glass: 'Glass blur',
          save: 'Save',
          cancel: 'Cancel',
          reset: 'Defaults',
          invalid: 'Pick a start date',
          tooltip: 'Exam countdown — drag the left edge to resize, click to edit',
        },
        zh: {
          before: '倒计时',
          days: '天',
          lessThanDay: '不足1天',
          inProgress: '进行中',
          done: '结束 🎉',
          setTitle: '点我设置考试时间',
          label: '名称',
          labelPlaceholder: '考试名称',
          target: '开始日期',
          end: '结束日期(可留空)',
          color: '颜色',
          colorAuto: '自动',
          settings: '倒计时设置',
          skin: '外观',
          skinAuto: '跟随界面',
          skinLight: '浅色',
          skinDark: '深色',
          glass: '玻璃透明',
          save: '保存',
          cancel: '取消',
          reset: '恢复默认',
          invalid: '请选择开始日期',
          tooltip: '考试倒计时 — 拖左边缘调宽,点击修改',
        },
      };

      function labels() {
        var lang = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
        return lang.indexOf('zh') === 0 ? TEXT.zh : TEXT.en;
      }

      function loadConfig() {
        try {
          var raw = localStorage.getItem(STORAGE_KEY);
          var cfg = raw ? JSON.parse(raw) : null;
          var merged = Object.assign({}, DEFAULTS, cfg && typeof cfg === 'object' ? cfg : {});
          // Configs saved by earlier revisions carried datetimes and a
          // yearly mode; date-only inputs need the date half, and the mode
          // concept is gone.
          if (typeof merged.target === 'string' && merged.target.indexOf('T') >= 0) {
            merged.target = merged.target.slice(0, 10);
          }
          if (typeof merged.end === 'string' && merged.end.indexOf('T') >= 0) {
            merged.end = merged.end.slice(0, 10);
          }
          delete merged.mode;
          if (merged.skin !== 'light' && merged.skin !== 'dark') merged.skin = '';
          merged.glass = merged.glass === true;
          if (typeof merged.width !== 'number' || !isFinite(merged.width)) {
            merged.width = DEFAULTS.width;
          }
          return merged;
        } catch {
          // A corrupted entry must not take the dock down; defaults are fine.
          return Object.assign({}, DEFAULTS);
        }
      }

      function saveConfig(cfg) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch {
          // Private-mode quota errors leave the pill on session defaults.
        }
      }

      function parseDate(value) {
        var time = Date.parse(value);
        return Number.isNaN(time) ? null : time;
      }

      /**
       * The widget's own color scheme. '' defers to the app theme through
       * the dsw alias vars; 'light' and 'dark' pin everything — pill,
       * editor, inputs, buttons — to a fixed white or black palette.
       */
      function palette(skin) {
        if (skin === 'light') {
          return {
            bg: '#ffffff',
            border: 'rgba(0,0,0,0.14)',
            text: '#1f2328',
            track: 'rgba(0,0,0,0.18)',
            editorBg: '#f6f7f9',
            inputBg: '#ffffff',
            glassBg: 'rgba(255,255,255,0.25)',
            glassBackdrop: 'blur(14px) saturate(140%)',
            glassBorder: 'rgba(255,255,255,0.65)',
            // Asymmetric specular rim: the top edge is by far the brightest,
            // the bottom picks up floor bounce, the sides stay subtle.
            glassShadow:
              '0 8px 24px rgba(0,0,0,0.10), inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -1px 1px rgba(0,0,0,0.06)',
            glassSheen:
              'linear-gradient(135deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0.15) 30%, transparent 60%)',
            glassSheenBlend: 'normal',
            glassEditorBg: 'rgba(255,255,255,0.3)',
          };
        }
        if (skin === 'dark') {
          return {
            bg: '#1f2126',
            border: 'rgba(255,255,255,0.16)',
            text: '#f0f2f5',
            track: 'rgba(255,255,255,0.22)',
            editorBg: '#26282e',
            inputBg: 'transparent',
            glassBg: 'rgba(255,255,255,0.10)',
            glassBackdrop: 'blur(8px) saturate(180%) brightness(1.1)',
            glassBorder: 'rgba(255,255,255,0.18)',
            glassShadow:
              '0 8px 32px rgba(0,0,0,0.25), inset 0 1px 1px rgba(255,255,255,0.55), inset 0 -1px 1px rgba(255,255,255,0.3), inset 1px 0 1px rgba(255,255,255,0.2), inset -1px 0 1px rgba(255,255,255,0.2)',
            glassSheen:
              'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.08) 28%, transparent 58%)',
            glassSheenBlend: 'screen',
            glassEditorBg: 'rgba(255,255,255,0.14)',
          };
        }
        return null;
      }

      // Glass surfaces for the follow-the-app skin: translucent mixes of
      // the theme vars, so the blur picks up whatever sits behind it.
      var AUTO_GLASS_BG =
        'color-mix(in srgb, #ffffff 12%, transparent)';
      var AUTO_GLASS_SHEEN =
        'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.08) 28%, transparent 58%)';
      var AUTO_GLASS_SHEEN_BLEND = 'screen';
      var AUTO_GLASS_EDITOR_BG =
        'color-mix(in srgb, #ffffff 16%, transparent)';
      var AUTO_GLASS_BACKDROP = 'blur(10px) saturate(180%) brightness(1.08)';
      var AUTO_GLASS_BORDER = 'rgba(255,255,255,0.45)';
      // Asymmetric specular rim shared by the follow-the-app skin.
      var AUTO_GLASS_SHADOW =
        '0 8px 32px rgba(0,0,0,0.22), inset 0 1px 1px rgba(255,255,255,0.55), inset 0 -1px 1px rgba(255,255,255,0.3), inset 1px 0 1px rgba(255,255,255,0.2), inset -1px 0 1px rgba(255,255,255,0.2)';

      /** A one-line countdown, whole days only: "19天". */
      function daysOnly(ms, t) {
        var days = Math.floor(ms / DAY);
        return days > 0 ? days + t.days : t.lessThanDay;
      }

      /**
       * The composer seat to watch for overlap. Multi-column layouts keep
       * offscreen seats in the DOM, so only seats with a meaningful visible
       * intersection count; the largest wins.
       */
      function findComposerSeat() {
        var seats = document.querySelectorAll('[data-composer-seat]');
        var best = null;
        var bestArea = 0;
        var vw = window.innerWidth;
        var vh = window.innerHeight;
        for (var i = 0; i < seats.length; i++) {
          var rect = seats[i].getBoundingClientRect();
          var ix = Math.min(rect.right, vw) - Math.max(rect.left, 0);
          var iy = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
          if (ix > 100 && iy > 50 && ix * iy > bestArea) {
            bestArea = ix * iy;
            best = seats[i];
          }
        }
        return best;
      }

      function Pill(react, portal) {
        var h = react.createElement;

        return function ExamCountdown(props) {
          void props;
          var first = loadConfig();
          var cfgState = react.useState(first);
          // A fresh install has no exam configured: open the editor right
          // away instead of making the user find the click first.
          var editingState = react.useState(parseDate(first.target) === null);
          var draftState = react.useState(null);
          var noteState = react.useState('');
          var nowState = react.useState(Date.now);
          // Hook order is fixed: the grip's hover highlight state rides
          // with the other hooks, never inside the JSX tree.
          var gripHoverState = react.useState(false);
          // The progress bar must reach a true zero: the pill's no-clip
          // floor leaves a couple of pixels of spare space, which would
          // otherwise keep a sliver of the fill visible. The bar hides
          // itself once its rendered width drops under 6px.
          var barWrapRef = react.useRef(null);
          var barVisibleState = react.useState(true);
          // In an open session the composer rests on the window floor —
          // the corner strip this widget parks in is then the send
          // button's home, and parking there blocks it. When a visible
          // composer card reaches into the corner strip, the pill hops
          // above the card instead; on the hero screen (and everywhere
          // else) it stays flush in the corner.
          var bottomOffsetState = react.useState(0);

          react.useEffect(() => {
            var update = () => {
              var offset = 0;
              var seat = findComposerSeat();
              if (seat !== null) {
                var rect = seat.getBoundingClientRect();
                var vh = window.innerHeight;
                var vw = window.innerWidth;
                // Hop ONLY for a real floor-resting composer card: bottom
                // edge within 8px of the window floor, right side in the
                // corner's horizontal range, and at most half the window
                // tall (full-height phantom seats must not fling the pill
                // to the top of the window).
                if (
                  rect.bottom >= vh - 8 &&
                  rect.height <= vh * 0.5 &&
                  rect.right > vw - 260 &&
                  rect.left < vw
                ) {
                  offset = Math.max(0, vh - rect.top + 6);
                }
              }
              bottomOffsetState[1](offset);
            };
            update();
            var timer = setInterval(update, 500);
            window.addEventListener('resize', update);
            return () => {
              clearInterval(timer);
              window.removeEventListener('resize', update);
            };
          }, []);

          react.useEffect(() => {
            var el = barWrapRef.current;
            if (el === null || typeof ResizeObserver !== 'function') return;
            var observer = new ResizeObserver(() => {
              barVisibleState[1](el.clientWidth >= 6);
            });
            observer.observe(el);
            return () => observer.disconnect();
          });

          react.useEffect(() => {
            var timer = setInterval(() => nowState[1](Date.now()), TICK_MS);
            var wake = () => nowState[1](Date.now());
            document.addEventListener('visibilitychange', wake);
            return () => {
              clearInterval(timer);
              document.removeEventListener('visibilitychange', wake);
            };
          }, []);

          var t = labels();
          var cfg = cfgState[0];
          var editing = editingState[0];
          var draft = draftState[0];
          var note = noteState[0];
          var now = nowState[0];
          // While the editor is open the draft drives the LOOK (skin, glass,
          // accent) — flipping a toggle previews instantly, no save needed.
          // Everything else (text, dates) commits on save.
          var eff = editing && draft !== null ? draft : cfg;
          var pal = palette(eff.skin);
          var glass = eff.glass === true;
          // The liquid-glass recipe: low blur (4-10px, higher reads as
          // frosted plastic), a 10-14% white tint, saturate for the pop,
          // and an asymmetric specular rim that does the actual glowing.
          var pillBack = glass ? (pal !== null ? pal.glassBackdrop : AUTO_GLASS_BACKDROP) : null;
          var pillShadow = glass ? (pal !== null ? pal.glassShadow : AUTO_GLASS_SHADOW) : 'none';
          var sheenBlend = pal !== null ? pal.glassSheenBlend : AUTO_GLASS_SHEEN_BLEND;
          // Brand-tinted glass: the accent breathes into the surface, so
          // the material reads even over a plain white page. Layered
          // backgrounds: accent tint on top, base glass below.
          var accentGlassTint =
            'color-mix(in srgb, ' + accent + ' 14%, transparent)';
          var accentGlassEditorTint =
            'color-mix(in srgb, ' + accent + ' 18%, transparent)';
          var pillBg = glass
            ? (pal !== null ? pal.glassBg : AUTO_GLASS_BG) + ', ' + accentGlassTint
            : pal !== null
              ? pal.bg
              : 'var(--dsw-alias-bg-layer-3, rgba(127,127,127,0.05))';
          var pillBorder = glass
            ? pal !== null
              ? pal.glassBorder
              : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))'
            : pal !== null
              ? pal.border
              : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))';

          var start = parseDate(cfg.target);
          // The end date is inclusive: the exam runs through that whole day.
          var end = parseDate(cfg.end);
          var endBoundary = end === null ? null : end + DAY - 1;
          var win = start === null ? null : { start: start, end: endBoundary };
          var running = win !== null && now >= start && (endBoundary === null || now <= endBoundary);
          var finished = endBoundary !== null && now > endBoundary;
          var urgent = win !== null && !finished && !running && start - now <= 7 * DAY;

          // The accent drives the dot, the bar AND the glass tint — a
          // brand-colored glass is the one form of glassmorphism that
          // stays visible on plain backgrounds (the white-on-white kind
          // disappears).
          var stateColor = finished
            ? 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.6))'
            : running
              ? '#e8b23c'
              : urgent
                ? '#e8603c'
                : '#1e90ff';
          var accent = typeof eff.color === 'string' && eff.color !== '' ? eff.color : stateColor;

          var setField = (key, value) => {
            draftState[1](Object.assign({}, draft, { [key]: value }));
            noteState[1]('');
          };

          var setWidth = (value) => {
            cfgState[1](Object.assign({}, cfgState[0], { width: Math.round(value) }));
          };

          var openEditor = () => {
            draftState[1](Object.assign({}, cfg));
            noteState[1]('');
            editingState[1](true);
          };

          var commit = () => {
            var next = Object.assign({}, draft);
            if (parseDate(next.target) === null) {
              noteState[1](t.invalid);
              return;
            }
            if (next.end !== '' && parseDate(next.end) === null) next.end = '';
            // The progress bar's total spans from the moment the countdown
            // was created to the exam start; stamp it on the first save.
            if (typeof next.createdAt !== 'number') next.createdAt = Date.now();
            saveConfig(next);
            cfgState[1](next);
            editingState[1](false);
          };

          var reset = () => {
            saveConfig(DEFAULTS);
            cfgState[1](Object.assign({}, DEFAULTS));
            draftState[1](Object.assign({}, DEFAULTS));
            noteState[1]('');
          };

          // What the pill says. Whole days only; the states read as one
          // short line each: a left part (title) and a right part (days /
          // state).
          var leftText;
          var rightText;
          if (finished) {
            leftText = cfg.label;
            rightText = t.done;
          } else if (running) {
            leftText = cfg.label;
            rightText = t.inProgress;
          } else if (win !== null) {
            leftText = t.before + ' ' + cfg.label;
            rightText = daysOnly(start - now, t);
          } else {
            leftText = t.setTitle;
            rightText = '';
          }

          // The progress bar between the name and the day count: remaining
          // time over the span since the countdown was created. Without a
          // creation stamp there is no honest total, so no bar. The accent
          // itself is computed near the top of the render (it also tints
          // the glass).
          var barEl = null;
          if (win !== null && typeof cfg.createdAt === 'number' && start > cfg.createdAt) {
            var total = start - cfg.createdAt;
            var remain = Math.max(0, start - now);
            var frac = Math.max(0, Math.min(1, remain / total));
            barEl = h(
              'div',
              {
                ref: barWrapRef,
                style: {
                  // Zero basis, zero floor: when the pill is squeezed the
                  // bar is the first thing to give, shrinking to nothing —
                  // the name and the day count never do. The ResizeObserver
                  // above hides what the floor leaves behind, so the bar
                  // truly reaches zero with no color sliver.
                  flex: '1 1 0px',
                  minWidth: '0px',
                  height: '7px',
                  borderRadius: '999px',
                  // The glass tube itself: translucent body, a 1px bright
                  // rim, and inner tube highlights along the top and
                  // bottom walls — light enters the tube, not around it.
                  background: glass
                    ? 'rgba(255,255,255,0.14)'
                    : pal !== null
                      ? pal.track
                      : 'rgba(127,127,127,0.25)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1px 1px rgba(255,255,255,0.22), inset 0 0 3px rgba(255,255,255,0.3)',
                  overflow: 'hidden',
                  margin: '0 10px',
                  visibility: barVisibleState[0] ? 'visible' : 'hidden',
                  transition: 'visibility .15s',
                },
              },
              // The liquid inside the tube: a white sheen at the top wall
              // dissolving into the accent body — depth, not a flat fill.
              h('div', {
                style: {
                  width: frac * 100 + '%',
                  height: '100%',
                  borderRadius: '999px',
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.5) 0%, ' +
                    accent +
                    ' 45%, ' +
                    accent +
                    ' 100%)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                  transition: 'width .4s',
                },
              }),
            );
          }

          var gripDrag = { x: 0, w: 0, el: null };
          var onGripDown = (event) => {
            // The grip stretches the pill's left edge; the right edge stays
            // glued to the interface corner. Dragging left widens, right
            // narrows — down to the no-bar content width, where the pill
            // refuses to shrink further instead of clipping text.
            event.preventDefault();
            event.stopPropagation();
            gripDrag.x = event.clientX;
            gripDrag.w = cfg.width;
            gripDrag.el = event.currentTarget;
            var move = (ev) => {
              var w = gripDrag.w + (gripDrag.x - ev.clientX);
              w = Math.max(MIN_WIDTH, Math.min(window.innerWidth - 60, w));
              setWidth(w);
            };
            var up = () => {
              window.removeEventListener('pointermove', move);
              window.removeEventListener('pointerup', up);
              try {
                // Store what the user actually sees: the rendered pill may
                // be wider than the stored width once the no-clip floor
                // (min-width: max-content) kicks in.
                var btn = gripDrag.el !== null ? gripDrag.el.closest('button') : null;
                if (btn !== null && btn.offsetWidth > 0) setWidth(btn.offsetWidth);
              } catch {}
              saveConfig(cfgState[0]);
            };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
          };

          var grip = h(
            'span',
            {
              onPointerDown: onGripDown,
              onClick: (event) => event.stopPropagation(),
              onMouseEnter: () => gripHoverState[1](true),
              onMouseLeave: () => gripHoverState[1](false),
              title: t.tooltip,
              style: {
                cursor: 'ew-resize',
                alignSelf: 'stretch',
                display: 'flex',
                alignItems: 'center',
                padding: '0 2px 0 0',
                touchAction: 'none',
                opacity: gripHoverState[0] ? 0.9 : 0.45,
                transition: 'opacity .15s',
              },
            },
            // Concentric with the pill's own left cap: the pill is ~26px
            // tall, so its 999px-radius left edge is a ~13px-radius
            // semicircle centered ~13px from the left border. This grip is
            // the same circle pulled 3px inward — equal gap everywhere, the
            // parallelism the harmony asks for. `overflow: visible` lets
            // the arc's leftmost point poke 1px past the viewBox.
            h(
              'svg',
              {
                width: 12,
                height: 26,
                viewBox: '0 0 12 26',
                'aria-hidden': true,
                style: { display: 'block', overflow: 'visible' },
              },
              h('path', {
                d: 'M 2.6 5.3 A 10 10 0 0 0 2.6 20.7',
                fill: 'none',
                stroke: 'currentColor',
                strokeWidth: 1.8,
                strokeLinecap: 'round',
              }),
            ),
          );

          var dot = h('span', {
            style: {
              width: '6px',
              height: '6px',
              borderRadius: '999px',
              flex: 'none',
              background: accent,
            },
          });

          var pill = h(
            'button',
            {
              type: 'button',
              'aria-expanded': editing,
              title: t.tooltip,
              onClick: () => {
                if (editing) editingState[1](false);
                else openEditor();
              },
              style: {
                appearance: 'none',
                font: 'inherit',
                fontSize: '12px',
                lineHeight: 1.4,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                position: 'relative',
                isolation: 'isolate',
                // The no-clip floor: never narrower than the pill's own
                // content. Squeezing the drag past this point visually
                // stops at "progress bar gone", with the countdown, name
                // and day count intact — the pill grows leftward instead
                // of clipping anything.
                minWidth: 'max-content',
                padding: '3px 12px 3px 4px',
                borderRadius: '999px',
                border: '1px solid ' + pillBorder,
                background: pillBg,
                backdropFilter: pillBack,
                WebkitBackdropFilter: pillBack,
                boxShadow: pillShadow,
                color: pal !== null ? pal.text : 'var(--dsw-alias-label-secondary, inherit)',
                transition: 'background .25s, border-color .25s, box-shadow .25s',
              },
            },
            grip,
            dot,
            h(
              'span',
              { style: { marginLeft: '8px' } },
              leftText,
            ),
            barEl,
            h('span', { style: { marginLeft: '8px', flex: 'none' } }, rightText),
            // The glass brick's sheen: a diagonal light sweep layered UNDER
            // the text (z-index -1 + isolation) with screen blending, so it
            // lights the surface without washing out the label.
            glass
              ? h('span', {
                  'aria-hidden': true,
                  style: {
                    position: 'absolute',
                    inset: '0px',
                    zIndex: -1,
                    borderRadius: 'inherit',
                    pointerEvents: 'none',
                    background: pal !== null ? pal.glassSheen : AUTO_GLASS_SHEEN,
                    mixBlendMode: sheenBlend,
                  },
                })
              : null,
          );

          var field = (labelText, key, type) =>
            h(
              'label',
              {
                key: key,
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: pal !== null ? pal.text : 'var(--dsw-alias-label-secondary, inherit)',
                },
              },
              h('span', { style: { flex: 'none' } }, labelText),
              h('input', {
                type: type || 'text',
                value: draft ? draft[key] || '' : '',
                placeholder: key === 'label' ? t.labelPlaceholder : '',
                onChange: (event) => setField(key, event.target.value),
                style: {
                  appearance: 'none',
                  font: 'inherit',
                  fontSize: '12px',
                  lineHeight: 1.4,
                  padding: '3px 8px',
                  borderRadius: '8px',
                  border: '1px solid ' + (pal !== null ? pal.border : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))'),
                  background: pal !== null ? pal.inputBg : 'var(--dsw-alias-bg-layer-2, transparent)',
                  color: 'inherit',
                  minWidth: 0,
                  flex: '1 1 120px',
                  colorScheme: 'dark light',
                },
              }),
            );

          var button = (labelText, onClick, key, primary) =>
            h(
              'button',
              {
                key: key,
                type: 'button',
                onClick: onClick,
                style: {
                  appearance: 'none',
                  font: 'inherit',
                  fontSize: '12px',
                  lineHeight: 1.4,
                  cursor: 'pointer',
                  padding: '4px 12px',
                  borderRadius: '8px',
                  border: primary
                    ? '1px solid transparent'
                    : '1px solid ' + (pal !== null ? pal.border : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))'),
                  background: primary
                    ? pal !== null
                      ? pal.text
                      : 'var(--dsw-alias-label-primary, currentColor)'
                    : 'none',
                  color: primary
                    ? pal !== null
                      ? pal.bg
                      : 'var(--dsw-alias-bg-layer-3, rgba(127,127,127,0.05))'
                    : pal !== null
                      ? pal.text
                      : 'var(--dsw-alias-label-secondary, inherit)',
                },
              },
              labelText,
            );

          var brandAccent = typeof cfg.color === 'string' && cfg.color !== '' ? cfg.color : '#1e90ff';
          var labelColor = pal !== null ? pal.text : 'var(--dsw-alias-label-secondary, inherit)';
          var borderColor = glass ? (pal !== null ? pal.glassBorder : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))') : pal !== null ? pal.border : 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))';
          var surfaceColor = glass ? (pal !== null ? pal.glassEditorBg : AUTO_GLASS_EDITOR_BG) + ', ' + accentGlassEditorTint : pal !== null ? pal.editorBg : 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.10))';

          var editorInput = function (key, type) {
            return h('input', {
              className: 'dsh-ec-input',
              type: type || 'text',
              value: draft ? draft[key] || '' : '',
              placeholder: key === 'label' ? t.labelPlaceholder : '',
              onChange: (event) => setField(key, event.target.value),
              style: {
                appearance: 'none',
                font: 'inherit',
                fontSize: '12px',
                lineHeight: 1.4,
                padding: '4px 10px',
                borderRadius: '9px',
                border: '1px solid ' + borderColor,
                background: pal !== null ? pal.inputBg : 'var(--dsw-alias-bg-layer-2, transparent)',
                color: 'inherit',
                minWidth: 0,
                flex: '1 1 auto',
                width: '100%',
                colorScheme: 'dark light',
              },
            });
          };
          var editorRow = function (key, labelText, control) {
            return h('div', {
              key: key,
              style: { display: 'flex', alignItems: 'center', gap: '10px' },
            },
              h('div', {
                style: {
                  width: '62px',
                  flex: 'none',
                  fontSize: '12px',
                  color: labelColor,
                  opacity: 0.72,
                },
              }, labelText),
              control,
            );
          };
          var editorGhost = function (labelText, onClick, key) {
            return h('button', {
              key: key,
              type: 'button',
              className: 'dsh-ec-btn',
              onClick: onClick,
              style: {
                appearance: 'none',
                font: 'inherit',
                fontSize: '12px',
                lineHeight: 1.4,
                cursor: 'pointer',
                padding: '4px 12px',
                borderRadius: '9px',
                border: '1px solid ' + borderColor,
                background: 'none',
                color: labelColor,
              },
            }, labelText);
          };
          var sheenSpan = glass
            ? h('span', {
                'aria-hidden': true,
                style: {
                  position: 'absolute',
                  inset: '0px',
                  zIndex: -1,
                  borderRadius: 'inherit',
                  pointerEvents: 'none',
                  background: pal !== null ? pal.glassSheen : AUTO_GLASS_SHEEN,
                  mixBlendMode: pal !== null ? pal.glassSheenBlend : AUTO_GLASS_SHEEN_BLEND,
                },
              })
            : null;

          var editor = editing
            ? h('div', {
                className: 'dsh-ec-panel',
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '9px',
                  marginBottom: '8px',
                  padding: '12px 12px 11px',
                  borderRadius: '14px',
                  position: 'relative',
                  isolation: 'isolate',
                  border: '1px solid ' + borderColor,
                  background: surfaceColor,
                  backdropFilter: glass ? (pal !== null ? pal.glassBackdrop : AUTO_GLASS_BACKDROP) : null,
                  WebkitBackdropFilter: glass ? (pal !== null ? pal.glassBackdrop : AUTO_GLASS_BACKDROP) : null,
                  boxShadow: glass ? (pal !== null ? pal.glassShadow : AUTO_GLASS_SHADOW) : 'none',
                  color: labelColor,
                  '--dsh-ec-accent': brandAccent,
                },
              },
                h('div', {
                  key: 'head',
                  style: { display: 'flex', alignItems: 'center' },
                },
                  h('div', {
                    style: {
                      fontSize: '12px',
                      fontWeight: 600,
                      letterSpacing: '0.3px',
                    },
                  }, t.settings),
                  h('div', { style: { flex: 1 } }),
                  h('button', {
                    key: 'x',
                    type: 'button',
                    className: 'dsh-ec-btn',
                    onClick: () => editingState[1](false),
                    title: t.cancel,
                    style: {
                      appearance: 'none',
                      border: 'none',
                      background: 'none',
                      color: 'inherit',
                      opacity: 0.6,
                      fontSize: '14px',
                      lineHeight: 1,
                      cursor: 'pointer',
                      padding: '2px 6px',
                      borderRadius: '8px',
                    },
                  }, '✕'),
                ),
                editorRow('label', t.label, editorInput('label')),
                editorRow('target', t.target, editorInput('target', 'date')),
                editorRow('end', t.end, editorInput('end', 'date')),
                editorRow('skin', t.skin,
                  h('div', {
                    style: { display: 'flex', gap: '6px', flex: '1 1 auto' },
                  },
                    [['', t.skinAuto], ['light', t.skinLight], ['dark', t.skinDark]].map((seg) => {
                      var active = (draft.skin || '') === seg[0];
                      return h('button', {
                        key: seg[0] === '' ? 'auto' : seg[0],
                        type: 'button',
                        className: 'dsh-ec-btn',
                        onClick: () => setField('skin', seg[0]),
                        style: {
                          appearance: 'none',
                          font: 'inherit',
                          fontSize: '12px',
                          cursor: 'pointer',
                          padding: '3px 12px',
                          borderRadius: '999px',
                          border: '1px solid ' + (active ? brandAccent : borderColor),
                          background: active
                            ? 'color-mix(in srgb, ' + brandAccent + ' 16%, transparent)'
                            : 'transparent',
                          color: active ? brandAccent : labelColor,
                          opacity: active ? 1 : 0.7,
                        },
                      }, seg[1]);
                    }),
                  )
                ),
                editorRow('color', t.color,
                  h('div', {
                    style: { display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 auto' },
                  },
                    h('input', {
                      type: 'color',
                      value:
                        typeof draft.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(draft.color)
                          ? draft.color
                          : '#1e90ff',
                      onChange: (event) => setField('color', event.target.value),
                      style: {
                        appearance: 'none',
                        width: '32px',
                        height: '24px',
                        padding: '0',
                        border: '1px solid ' + borderColor,
                        borderRadius: '8px',
                        background: 'none',
                        cursor: 'pointer',
                        flex: 'none',
                      },
                    }),
                    editorGhost(t.colorAuto, () => setField('color', ''), 'colorauto'),
                  )
                ),
                editorRow('glass', t.glass,
                  h('div', {
                    role: 'switch',
                    'aria-checked': draft ? draft.glass === true : false,
                    onClick: (event) => {
                      event.stopPropagation();
                      setField('glass', !(draft ? draft.glass === true : false));
                    },
                    style: {
                      width: '36px',
                      height: '20px',
                      borderRadius: '999px',
                      position: 'relative',
                      cursor: 'pointer',
                      flex: 'none',
                      background: (draft ? draft.glass === true : false)
                        ? brandAccent
                        : pal !== null
                          ? pal.track
                          : 'rgba(127,127,127,0.35)',
                      transition: 'background .2s',
                      border: '1px solid ' + borderColor,
                    },
                  },
                    h('div', {
                      style: {
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        position: 'absolute',
                        top: '2px',
                        left: (draft ? draft.glass === true : false) ? '18px' : '2px',
                        transition: 'left .2s',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                      },
                    }),
                  )
                ),
                note
                  ? h('div', {
                      role: 'status',
                      style: { fontSize: '12px', color: '#e8603c' },
                    }, note)
                  : null,
                h('div', {
                  key: 'foot',
                  style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' },
                },
                  editorGhost(t.reset, reset, 'reset'),
                  h('div', { style: { flex: 1 } }),
                  editorGhost(t.cancel, () => editingState[1](false), 'cancel'),
                  h('button', {
                    key: 'save',
                    type: 'button',
                    className: 'dsh-ec-btn',
                    onClick: commit,
                    style: {
                      appearance: 'none',
                      font: 'inherit',
                      fontSize: '12px',
                      lineHeight: 1.4,
                      cursor: 'pointer',
                      padding: '5px 16px',
                      borderRadius: '9px',
                      border: '1px solid transparent',
                      background: brandAccent,
                      color: '#ffffff',
                    },
                  }, t.save),
                ),
                sheenSpan,
              )
            : null;

          var wrap = (style) =>
            h(
              'div',
              {
                style: Object.assign(
                  {
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    width: cfg.width + 'px',
                    maxWidth: '100%',
                  },
                  style,
                ),
              },
              // Editor first, pill last: the container is pinned to the
              // viewport corner via bottom/right 0, so its content grows
              // upward — the open editor unfolds above the pill instead of
              // past the screen edge.
              editing ? editor : null,
              pill,
            );

          // Flush into the viewport's bottom-right corner — lifted above
          // the composer card whenever one reaches into the corner strip,
          // so the send button underneath is never blocked.
          var overlay = wrap({
            position: 'fixed',
            right: 0,
            bottom: bottomOffsetState[0],
            zIndex: 2147483000,
          });

          // The portal matters only on the conversation-dock fallback path,
          // where this component renders inside the composer's containing
          // block; from the standalone body root it is a no-op formality.
          if (portal !== null && typeof portal.createPortal === 'function') {
            return portal.createPortal(overlay, document.body);
          }
          return overlay;
        };
      }

      function mount(ctx) {
        // The editor's polish lives in a real stylesheet: focus glow,
        // button hover/press feedback, and the panel's entrance animation.
        // Inline styles cannot express pseudo-classes.
        try {
          if (document.getElementById('dsh-exam-countdown-style') === null) {
            var styleEl = document.createElement('style');
            styleEl.id = 'dsh-exam-countdown-style';
            styleEl.textContent = [
              '.dsh-ec-panel { animation: dsh-ec-rise .22s ease; }',
              '@keyframes dsh-ec-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }',
              '.dsh-ec-input:focus { outline: none; border-color: var(--dsh-ec-accent, #1e90ff) !important; box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsh-ec-accent, #1e90ff) 25%, transparent); }',
              '.dsh-ec-btn { transition: filter .15s, transform .1s, background .2s; }',
              '.dsh-ec-btn:hover { filter: brightness(1.08); }',
              '.dsh-ec-btn:active { transform: scale(0.96); }',
            ].join('\n');
            document.head.appendChild(styleEl);
          }
        } catch {}
        var react;
        try {
          react = require('react');
        } catch (error) {
          console.error('[dsh-exam-countdown] widget skipped: ' + error);
          return;
        }
        // createRoot/createPortal live on react-dom; either entry may be
        // exposed by the host's module loader. Absent both, the component
        // degrades to the conversation dock slot.
        var portal = null;
        try {
          portal = require('react-dom/client');
        } catch {
          try {
            portal = require('react-dom');
          } catch {
            portal = null;
          }
        }

        var Pill_ = Pill(react, portal);

        // Preferred path: an independent React root hanging off
        // document.body. It renders on every screen — the hero/new-session
        // page included, where conversation.input.dock is never mounted —
        // and no composer containing block can clip it.
        var standalone = false;
        try {
          if (react !== null && react !== undefined && Pill_ !== null && portal !== null && typeof portal.createRoot === 'function') {
            // Hot rebuilds re-run apply on the same page without reloading
            // it: drop any container a previous revision left behind, or
            // pills would stack up one per rebuild.
            var stale = document.querySelectorAll('[data-dsh-exam-countdown-root]');
            for (var s = 0; s < stale.length; s++) stale[s].remove();
            var container = document.createElement('div');
            container.setAttribute('data-dsh-exam-countdown-root', '');
            document.body.appendChild(container);
            var root = portal.createRoot(container);
            root.render(react.createElement(Pill_));
            standalone = true;
            // Retire this revision's pill when the module scope tears down.
            // Cordis `effect` runs its callback NOW and registers the
            // RETURNED function as the disposer (the modsearch pattern), so
            // hand back the teardown instead of doing the work inline —
            // doing it inline unmounts the pill the moment it mounts.
            if (typeof ctx.effect === 'function') {
              try {
                ctx.effect(
                  () => () => {
                    try {
                      root.unmount();
                    } catch {}
                    try {
                      container.remove();
                    } catch {}
                  },
                  'exam-countdown: standalone root',
                );
              } catch {}
            }
          }
        } catch (error) {
          console.error('[dsh-exam-countdown] standalone root failed: ' + error);
          standalone = false;
        }
        if (standalone) return;

        // Fallback for hosts without react-dom: the conversation dock slot
        // item (renders only when an open session is on screen).
        if (Pill_ === null || typeof ctx.inject !== 'function') return;
        ctx.inject(['slots'], (scope) => {
          if (!ctx.slots || typeof ctx.slots.inject !== 'function') return;
          var unwatch = ctx.slots.inject('conversation.input.dock', () =>
            ctx.slots.register(
              {
                name: 'conversation.input.dock',
                id: 'exam-countdown-pill',
                order: 120,
              },
              Pill_,
            ),
          );
          if (typeof scope.effect === 'function') {
            scope.effect(
              () => () => {
                try {
                  if (typeof unwatch === 'function') unwatch();
                } catch {}
              },
              'exam-countdown: dock slot',
            );
          }
        });
      }

      function apply(ctx) {
        mount(ctx);
      }

      exports.apply = apply;
      // `slots` is optional, so it is not a required inject of this plugin.
      exports.inject = [];
      return module.exports;
    },
  });
} else {
  console.warn('[dsh-exam-countdown] no window.__ModuleLoader__ — widget not loaded');
}
