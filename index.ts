import '@logseq/libs'
import { SettingSchemaDesc } from '@logseq/libs/dist/LSPlugin'

const settings: SettingSchemaDesc[] = [
  {
    title: "Keybinding for Pomodoro Technique",
    key: "pomodoroTechniqueKeybinding",
    type: "string",
    default: "mod+o",
    description: "Keybinding to open Pomodoro Timer",
  },
  {
    title: "Pomodoro Time Length",
    key: "pomodoroTimeLength",
    type: "number",
    default: 25,
    description: "Set the length of your pomodoro in minutes",
  },
  {
    title: "Break Time Length",
    key: "breakTimeLength",
    type: "number",
    default: 5,
    description: "Set the length of your break timer in minutes",
  },
]
logseq.useSettingsSchema(settings);

/**
 * main entry
 */
async function main () {
  const genRandomStr = () => Math.random().
    toString(36).
    replace(/[^a-z]+/g, '').
    substr(0, 5)

  /**
   * Helper to update a renderer macro's arguments in block content.
   * `macroId` is the full identity string (e.g. "pomodoro_abcde" or "break_abcde").
   * `newArgs` are the comma-separated args to place after the macro id.
   */
  async function updateBlockMacro(blockUuid: string, macroId: string, newArgs: string) {
    const block = await logseq.Editor.getBlock(blockUuid)
    const content = block?.content || ""
    if (!content) return

    const regExp = new RegExp(`\\:${macroId}(,[^}]*)?`, 'g')
    const newFlag = `:${macroId},${newArgs}`
    const newContent = content.replace(regExp, newFlag)
    if (!newContent) return
    await logseq.Editor.updateBlock(blockUuid, newContent)
  }

  // models
  logseq.provideModel({
    async startPomoTimer (e: any) {
      const { pomoId, slotId, blockUuid, durationMins, timerType } = e.dataset
      const timestamp = Date.now()
      const macroId = `${timerType || 'pomodoro'}_${pomoId}`
      await updateBlockMacro(blockUuid, macroId, `${durationMins},${timestamp}`)
      const fullPomoId = `pomodoro-timer-start_${pomoId}`
      renderTimer({ pomoId: fullPomoId, slotId, startTime: timestamp, durationMins, timerType: timerType || 'pomodoro', blockUuid })
    },

    async pausePomoTimer (e: any) {
      const { pomoId, blockUuid, durationMins, startTime, timerType } = e.dataset
      const elapsed = Math.floor((Date.now() - Number(startTime)) / 1000)
      const totalSecs = Number(durationMins) * 60
      const remaining = Math.max(0, totalSecs - elapsed)
      const macroId = `${timerType || 'pomodoro'}_${pomoId}`
      await updateBlockMacro(blockUuid, macroId, `${durationMins},paused,${remaining}`)
    },

    async resumePomoTimer (e: any) {
      const { pomoId, slotId, blockUuid, durationMins, remainingSecs, timerType } = e.dataset
      const totalSecs = Number(durationMins) * 60
      const elapsed = totalSecs - Number(remainingSecs)
      const newStartTime = Date.now() - (elapsed * 1000)
      const macroId = `${timerType || 'pomodoro'}_${pomoId}`
      await updateBlockMacro(blockUuid, macroId, `${durationMins},${newStartTime}`)
      const fullPomoId = `pomodoro-timer-start_${pomoId}`
      renderTimer({ pomoId: fullPomoId, slotId, startTime: newStartTime, durationMins, timerType: timerType || 'pomodoro', blockUuid })
    },

    async cancelPomoTimer (e: any) {
      const { pomoId, blockUuid, durationMins, timerType } = e.dataset
      const macroId = `${timerType || 'pomodoro'}_${pomoId}`
      await updateBlockMacro(blockUuid, macroId, `${durationMins},cancelled`)
    },
  })

  logseq.provideStyle(`
    .pomodoro-timer-btn {
      border: 1px solid var(--ls-border-color);
      white-space: initial;
      padding: 0 4px;
      font-size: 15px;
      border-radius: 4px;
      user-select: none;
      cursor: default;
      display: inline-flex;
      align-content: center;
    }

    .pomodoro-timer-btn.is-start:hover {
      opacity: .8;
    }

    .pomodoro-timer-btn.is-start:active {
      opacity: .6;
    }

    .pomodoro-timer-btn.is-start {
      padding: 0 6px;
      cursor: pointer;
    }

    .pomodoro-timer-btn.is-pending {
      padding: 0 6px;
      font-family: Helvetica,Times New Roman,Microsoft Yahei;
      cursor: pointer;
    }

    .pomodoro-timer-btn.is-pending.is-pomodoro {
      background-color: #f6dbdb;
      border-color: #edbdbd;
      color: #cd3838;
    }

    .pomodoro-timer-btn.is-pending.is-break {
      background-color: #dbe3f6;
      border-color: #bdcaed;
      color: #3848cd;
    }

    .pomodoro-timer-btn.is-done {
      width: auto;
      background-color: #defcf0;
      border-color: #9ddbc7;
      color: #0F9960;
    }

    .pomodoro-timer-btn.is-cancelled {
      width: auto;
      background-color: #f0f0f0;
      border-color: #ccc;
      color: #999;
      text-decoration: line-through;
    }

    .pomodoro-timer-btn.is-paused {
      padding: 0 6px;
      font-family: Helvetica,Times New Roman,Microsoft Yahei;
    }

    .pomodoro-timer-btn.is-paused.is-pomodoro {
      background-color: #fdf3db;
      border-color: #edddbd;
      color: #b8860b;
    }

    .pomodoro-timer-btn.is-paused.is-break {
      background-color: #dbdff6;
      border-color: #bdc4ed;
      color: #4a50a8;
    }

    .pomodoro-pause-controls {
      display: inline-flex;
      gap: 4px;
      margin-left: 4px;
    }

    .pomodoro-pause-controls button {
      border: 1px solid var(--ls-border-color);
      padding: 0 6px;
      font-size: 13px;
      border-radius: 4px;
      cursor: pointer;
      background: white;
    }

    .pomodoro-pause-controls button:hover {
      opacity: .8;
    }

    .pomodoro-pause-controls button.resume-btn {
      background-color: #defcf0;
      border-color: #9ddbc7;
      color: #0F9960;
    }

    .pomodoro-pause-controls button.cancel-btn {
      background-color: #fde8e8;
      border-color: #edbdbd;
      color: #cd3838;
    }
  `)

  function getEmoji(timerType: string) {
    return timerType === 'break' ? '😴' : '🍅'
  }

  function getDefaultDuration(timerType: string) {
    if (timerType === 'break') {
      return logseq.settings?.breakTimeLength || 5
    }
    return logseq.settings?.pomodoroTimeLength || 25
  }

  // entries
  logseq.Editor.registerSlashCommand('🍅 Pomodoro Timer', async () => {
    const durationMins = logseq.settings?.pomodoroTimeLength || 25
    await logseq.Editor.insertAtEditingCursor(
      `{{renderer :pomodoro_${genRandomStr()},${durationMins}}} 🍅(${durationMins} min) `,
    )
  })

  logseq.Editor.registerSlashCommand('😴 Break Timer', async () => {
    const durationMins = logseq.settings?.breakTimeLength || 5
    await logseq.Editor.insertAtEditingCursor(
      `{{renderer :break_${genRandomStr()},${durationMins}}} 😴(${durationMins} min) `,
    )
  })

  // CommandShortcut
  logseq.App.registerCommandShortcut(
    { binding: logseq.settings?.pomodoroTechniqueKeybinding as string|| "alt+o" },
    async () => {
      const durationMins = logseq.settings?.pomodoroTimeLength || 25
      await logseq.Editor.insertAtEditingCursor(
        `{{renderer :pomodoro_${genRandomStr()},${durationMins}}} 🍅(${durationMins} min) `,
      )
    }
  )

  /**
   * @param pomoId
   * @param slotId
   * @param startTime
   * @param durationMins
   * @param timerType
   */
  function renderTimer ({
    pomoId, slotId,
    startTime, durationMins,
    timerType, blockUuid,
  }: any) {
    if (!startTime) return
    const durationTime = (durationMins || getDefaultDuration(timerType || 'pomodoro')) * 60
    const keepKey = `${logseq.baseInfo.id}--${pomoId}`
    const emoji = getEmoji(timerType || 'pomodoro')
    const typeClass = timerType === 'break' ? 'is-break' : 'is-pomodoro'

    function _render (init: boolean) {
      const nowTime = Date.now()
      const offsetTime = Math.floor((nowTime - startTime) / 1000)
      const isDone = durationTime < offsetTime
      const humanTime = () => {
        const offset = durationTime - offsetTime
        const minus = Math.floor(offset / 60)
        const secs = offset % 60
        return `${(minus < 10 ? '0' : '') + minus}:${(secs < 10 ? '0' : '') + secs}`
      }
      if(!init && isDone){
        const label = timerType === 'break' ? '😴 Break' : '🍅 Pomodoro'
        logseq.UI.showMsg(`${label} is Done!`)
      }
      const provideUi = (isDone: boolean, time: string) => {
        logseq.provideUI({
          key: pomoId,
          slot: slotId,
          reset: true,
          template: `
          ${!isDone ?
            `<a class="pomodoro-timer-btn is-pending ${typeClass}"
                data-on-click="pausePomoTimer"
                data-pomo-id="${pomoId.replace('pomodoro-timer-start_', '')}"
                data-block-uuid="${blockUuid}"
                data-duration-mins="${durationMins}"
                data-start-time="${startTime}"
                data-timer-type="${timerType || 'pomodoro'}"
                title="Click to pause"
              >${emoji} ${time}</a>` :
            `<a class="pomodoro-timer-btn is-done">${emoji} ✅</a>`
          }
        `,
        })
      }
      Promise.resolve(init || logseq.UI.queryElementById(keepKey)).then((res) => {
        if (res) {
          provideUi(isDone, humanTime())
          !isDone && setTimeout(() => {
            _render(false)
          }, 1000)
        }
      })
    }

    _render(true)
  }

  logseq.App.onMacroRendererSlotted(({ slot, payload }) => {
    let [type, durationMins, arg3, arg4] = payload.arguments
    const isPomodoro = type?.startsWith(':pomodoro_')
    const isBreak = type?.startsWith(':break_')
    if (!isPomodoro && !isBreak) return
    const timerType = isBreak ? 'break' : 'pomodoro'
    const identity = type.split('_')[1]?.trim()
    if (!identity) return
    const emoji = getEmoji(timerType)

    if (!durationMins){
      durationMins = String(getDefaultDuration(timerType))
    }
    const pomoId = 'pomodoro-timer-start_' + identity

    // Cancelled state
    if (arg3 === 'cancelled') {
      return logseq.provideUI({
        key: pomoId,
        slot, reset: true,
        template: `<a class="pomodoro-timer-btn is-cancelled">${emoji} cancelled</a>`,
      })
    }

    // Paused state
    if (arg3 === 'paused') {
      const remainingSecs = Number(arg4) || 0
      const mins = Math.floor(remainingSecs / 60)
      const secs = remainingSecs % 60
      const timeStr = `${(mins < 10 ? '0' : '') + mins}:${(secs < 10 ? '0' : '') + secs}`
      const typeClass = timerType === 'break' ? 'is-break' : 'is-pomodoro'
      return logseq.provideUI({
        key: pomoId,
        slot, reset: true,
        template: `
          <span style="display:inline-flex;align-items:center;gap:4px;">
            <a class="pomodoro-timer-btn is-paused ${typeClass}">${emoji} ⏸ ${timeStr}</a>
            <span class="pomodoro-pause-controls">
              <button class="resume-btn"
                data-slot-id="${slot}"
                data-pomo-id="${identity}"
                data-block-uuid="${payload.uuid}"
                data-duration-mins="${durationMins}"
                data-remaining-secs="${remainingSecs}"
                data-timer-type="${timerType}"
                data-on-click="resumePomoTimer"
              >▶ Resume</button>
              <button class="cancel-btn"
                data-pomo-id="${identity}"
                data-block-uuid="${payload.uuid}"
                data-duration-mins="${durationMins}"
                data-timer-type="${timerType}"
                data-on-click="cancelPomoTimer"
              >✕ Cancel</button>
            </span>
          </span>
        `,
      })
    }

    // Not started
    const startTime = arg3
    if (!startTime?.trim()) {
      return logseq.provideUI({
        key: pomoId,
        slot, reset: true,
        template: `
          <button
          class="pomodoro-timer-btn is-start"
          data-slot-id="${slot}"
          data-pomo-id="${identity}"
          data-block-uuid="${payload.uuid}"
          data-duration-mins="${durationMins}"
          data-timer-type="${timerType}"
          data-on-click="startPomoTimer">
          ${emoji} START
          </button>
        `,
      })
    }

    // Running
    renderTimer({ pomoId, slotId: slot, startTime, durationMins, timerType, blockUuid: payload.uuid })
  })

}

// bootstrap
logseq.ready(main).catch(console.error)
