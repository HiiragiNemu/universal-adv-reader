"use client";

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, LockOpen, ShieldAlert } from 'lucide-react';
import { isNightTheme, type Theme } from '@/app/providers';
import {
  getKanaR18ServerSnapshot,
  getKanaR18Snapshot,
  lockKanaR18,
  subscribeKanaR18State,
  unlockKanaR18WithPassphrase,
  type KanaR18LockSnapshot,
} from '@/lib/kana-r18-lock';

export function useKanaR18LockState(): KanaR18LockSnapshot {
  return useSyncExternalStore(
    subscribeKanaR18State,
    getKanaR18Snapshot,
    getKanaR18ServerSnapshot,
  );
}

function cardRadiusClass(theme: Theme): string {
  if (theme === 'light' || theme === 'frost') {
    return 'rounded-[0.16rem]';
  }
  return 'rounded-xl';
}

function bannerRadiusClass(theme: Theme): string {
  if (theme === 'light' || theme === 'frost') {
    return 'rounded-[0.16rem]';
  }
  return 'rounded-lg';
}

function controlRadiusClass(theme: Theme): string {
  if (theme === 'light' || theme === 'frost') {
    return 'rounded-[0.16rem]';
  }
  return 'rounded-lg';
}

function surfaceClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-400/40 bg-slate-950/75 text-slate-100';
  }
  if (isNightTheme(theme)) {
    return 'border-[#65686b]/70 bg-[#1b1d1f]/92 text-[#e8e8e8]';
  }
  if (theme === 'green') {
    return 'border-[#587366]/65 bg-[#e4f1e8]/92 text-[#17382d]';
  }
  if (theme === 'paper') {
    return 'border-[#4b3b23]/35 bg-[#f2e8cc]/92 text-[#29251e] shadow-[4px_6px_16px_rgba(55,42,24,0.12)]';
  }
  return 'border-[#3e4345]/30 bg-[#f4f5f5]/95 text-[#25292a] shadow-[3px_4px_10px_rgba(29,32,33,0.1)]';
}

function badgeClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'rounded-[0.16rem] border-cyan-300/50 bg-cyan-500/15 text-cyan-100';
  }
  if (isNightTheme(theme)) {
    return 'rounded-full border-[#747c80]/60 bg-white/10 text-[#f2f4f5]';
  }
  if (theme === 'green') {
    return 'rounded-full border-[#587366]/55 bg-[#d4e8da] text-[#17382d]';
  }
  if (theme === 'paper') {
    return 'rounded-full border-[#4b3b23]/40 bg-[#e7d9b3] text-[#29251e]';
  }
  return 'rounded-[0.16rem] border-[#383d3e]/55 bg-[#555c5d] text-[#f5f6f6]';
}

function inputClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-400/35 bg-black/45 text-slate-100 placeholder:text-slate-400 focus:border-cyan-300';
  }
  if (isNightTheme(theme)) {
    return 'border-[#5c6165] bg-[#111314]/85 text-[#e8e8e8] placeholder:text-[#90969a] focus:border-[#9aa1a6]';
  }
  if (theme === 'green') {
    return 'border-[#587366]/55 bg-white/90 text-[#17382d] placeholder:text-[#4e6f54] focus:border-[#2b644e]';
  }
  if (theme === 'paper') {
    return 'border-[#4b3b23]/30 bg-[#faf3da]/95 text-[#29251e] placeholder:text-[#7c6a50] focus:border-[#55452e]';
  }
  return 'border-[#3e4345]/30 bg-white text-[#282c2d] placeholder:text-[#777e81] focus:border-[#3f4546]';
}

function primaryButtonClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-300/70 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30';
  }
  if (isNightTheme(theme)) {
    return 'border-[#80878c] bg-[#383e42] text-[#f5f7f8] hover:bg-[#495055]';
  }
  if (theme === 'green') {
    return 'border-[#2b644e] bg-[#2b644e] text-white hover:bg-[#1f4d3b]';
  }
  if (theme === 'paper') {
    return 'border-[#55452e] bg-[#55452e] text-[#fff8e5] hover:bg-[#423522]';
  }
  return 'border-[#454b4c] bg-[#4d5455] text-[#f5f6f6] hover:bg-[#3a4041]';
}

function secondaryButtonClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-400/35 bg-white/5 text-slate-100 hover:bg-cyan-500/15';
  }
  if (isNightTheme(theme)) {
    return 'border-[#65686b] bg-white/5 text-[#e8e8e8] hover:bg-white/10';
  }
  if (theme === 'light') {
    return 'border-[#3e4345]/35 bg-white/90 text-[#303536] hover:bg-[#e5e7e7]';
  }
  return 'border-current/30 bg-white/55 text-current hover:bg-white/85';
}

function checkboxAccentClass(theme: Theme): string {
  if (theme === 'frost') return 'accent-cyan-400';
  if (isNightTheme(theme)) return 'accent-slate-400';
  if (theme === 'green') return 'accent-[#2b644e]';
  if (theme === 'paper') return 'accent-[#55452e]';
  return 'accent-[#4d5455]';
}

function focusRingClass(theme: Theme): string {
  if (theme === 'frost') return 'ring-2 ring-cyan-400/70';
  if (isNightTheme(theme)) return 'ring-2 ring-slate-300/60';
  if (theme === 'green') return 'ring-2 ring-[#2b644e]/60';
  if (theme === 'paper') return 'ring-2 ring-[#55452e]/55';
  return 'ring-2 ring-[#4d5455]/60';
}

function KanaR18UnlockForm({
  theme,
  compact = false,
  idPrefix,
  onUnlocked,
}: {
  theme: Theme;
  compact?: boolean;
  idPrefix: string;
  onUnlocked?: () => void;
}) {
  const state = useKanaR18LockState();
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const result = await unlockKanaR18WithPassphrase(passphrase, { remember });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassphrase('');
      onUnlocked?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? 'mt-1.5 space-y-1.5 sm:mt-2 sm:space-y-2' : 'mt-3 space-y-2.5'} data-kana-r18-form="true">
      <div className="flex flex-wrap items-stretch gap-1.5 sm:gap-2">
        <div className="relative min-w-0 flex-1 basis-36 sm:basis-44">
          <label htmlFor={`${idPrefix}-input`} className="sr-only">
            输入加奈 R18 解锁密码
          </label>
          <input
            id={`${idPrefix}-input`}
            type={showPassphrase ? 'text' : 'password'}
            value={passphrase}
            onChange={(event) => {
              setPassphrase(event.target.value);
              if (error) setError('');
            }}
            placeholder="请输入解锁密码"
            autoComplete="off"
            spellCheck={false}
            disabled={submitting || state.checking}
            data-kana-r18-input="true"
            className={`w-full border ${compact ? 'py-1.5 pl-2.5 pr-8 text-xs sm:py-2 sm:pl-3 sm:pr-9 sm:text-sm' : 'py-2 pl-3 pr-9 text-sm'} outline-none transition ${controlRadiusClass(theme)} ${inputClasses(theme)}`}
          />
          <button
            type="button"
            onClick={() => setShowPassphrase((value) => !value)}
            aria-label={showPassphrase ? '隐藏密码' : '显示密码'}
            title={showPassphrase ? '隐藏密码' : '显示密码'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 opacity-70 hover:opacity-100 sm:right-2"
          >
            {showPassphrase ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
          </button>
        </div>
        <button
          type="submit"
          disabled={submitting || state.checking || !passphrase.trim()}
          data-kana-r18-submit="true"
          className={`inline-flex ${compact ? 'min-h-8 px-3 py-1.5 sm:min-h-10 sm:px-4 sm:py-2' : 'min-h-10 px-4 py-2'} shrink-0 items-center justify-center gap-1.5 border text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${controlRadiusClass(theme)} ${primaryButtonClasses(theme)}`}
        >
          <KeyRound size={14} aria-hidden="true" />
          {submitting || state.checking ? '验证密钥中…' : '解锁 R18 内容'}
        </button>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] opacity-80 select-none sm:gap-2 sm:text-xs">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          data-kana-r18-remember="true"
          className={`h-3.5 w-3.5 rounded ${checkboxAccentClass(theme)}`}
        />
        <span className="sm:hidden">本浏览器记住解锁状态</span>
        <span className="hidden sm:inline">在当前浏览器记住解锁状态（不勾选则关闭标签页后自动重新锁定）</span>
      </label>
      {error && (
        <p role="alert" data-kana-r18-error="true" className="text-xs font-semibold text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}

export function KanaR18SceneLockCard({
  elementId,
  sceneId,
  labelCn,
  labelJp,
  lineCount,
  mode,
  theme,
  focused,
}: {
  elementId: string;
  sceneId: string;
  labelCn: string;
  labelJp: string;
  lineCount: number;
  mode: 'cn' | 'split' | 'jp';
  theme: Theme;
  focused?: boolean;
}) {
  const title = mode === 'jp' ? labelJp : labelCn;
  return (
    <section
      id={elementId}
      data-kana-r18-locked="true"
      data-kana-r18-scene={sceneId}
      aria-label={`${title}，R18 加密内容`}
      className={`my-5 border p-4 shadow-sm transition ${cardRadiusClass(theme)} ${surfaceClasses(theme)} ${
        focused ? focusRingClass(theme) : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[11px] font-bold ${badgeClasses(theme)}`}>
          <Lock size={12} aria-hidden="true" />
          R18 密钥保护
        </span>
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="ml-auto text-xs opacity-75">已加密 {lineCount} 段正文</span>
      </div>
      {mode === 'split' && labelJp && labelJp !== title && (
        <p className="mt-0.5 text-xs opacity-65" lang="ja">{labelJp}</p>
      )}
      <p className="mt-2 text-xs leading-relaxed opacity-85">
        此片段属于《加奈～欢迎回来～》R18 剧情，原文与对应语音已通过 AES-256-GCM 加密。输入正确密码后将立即在本地浏览器解密并解锁全部加奈 R18 章节。
      </p>
      <KanaR18UnlockForm theme={theme} idPrefix={`kana-r18-scene-${sceneId}`} />
    </section>
  );
}

export function KanaR18ReaderBanner({
  theme,
  sceneCount,
  lockedLineCount,
  onJumpToFirstLocked,
  onLock,
}: {
  theme: Theme;
  sceneCount: number;
  lockedLineCount: number;
  onJumpToFirstLocked?: () => void;
  onLock?: () => void;
}) {
  const state = useKanaR18LockState();
  const [formOpen, setFormOpen] = useState(false);

  if (state.unlocked) {
    return (
      <aside
        data-kana-r18-banner="unlocked"
        className={`mb-2 flex items-center justify-between gap-2 border px-2.5 py-1.5 text-xs leading-snug sm:mb-3 sm:flex-wrap sm:px-3 sm:py-2 sm:leading-relaxed ${bannerRadiusClass(theme)} ${surfaceClasses(theme)}`}
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <LockOpen size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate sm:hidden">加奈 R18 已解锁（{sceneCount} 处）</span>
          <span className="hidden sm:inline">
            《加奈～欢迎回来～》R18 内容已解锁（本篇共 {sceneCount} 处加密片段，当前显示完整正文与语音）。
          </span>
        </div>
        <button
          type="button"
          data-kana-r18-relock="true"
          onClick={() => {
            lockKanaR18();
            onLock?.();
          }}
          className={`inline-flex min-h-7 shrink-0 items-center gap-1 border px-2 py-1 text-[11px] font-bold transition sm:min-h-8 sm:px-2.5 sm:text-xs ${controlRadiusClass(theme)} ${secondaryButtonClasses(theme)}`}
        >
          <Lock size={12} aria-hidden="true" />
          重新锁定
        </button>
      </aside>
    );
  }

  return (
    <aside
      data-kana-r18-banner="locked"
      className={`mb-2 border px-2.5 py-1.5 text-xs leading-snug sm:mb-3 sm:px-3 sm:py-2.5 sm:leading-relaxed ${bannerRadiusClass(theme)} ${surfaceClasses(theme)}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate sm:hidden">
            加奈 R18 加密 <strong>{sceneCount}</strong> 处（{lockedLineCount} 段）
          </span>
          <span className="hidden sm:inline">
            本篇包含 <strong>{sceneCount}</strong> 处《加奈～欢迎回来～》R18 加密片段（共 {lockedLineCount} 段正文）；默认隐藏加密片段，可正常阅读全年龄剧情。
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onJumpToFirstLocked && (
            <button
              type="button"
              onClick={onJumpToFirstLocked}
              className={`inline-flex min-h-7 items-center gap-1 border px-2 py-1 text-[11px] font-bold transition sm:min-h-8 sm:px-2.5 sm:text-xs ${controlRadiusClass(theme)} ${secondaryButtonClasses(theme)}`}
            >
              定位加密片段
            </button>
          )}
          <button
            type="button"
            data-kana-r18-banner-toggle="true"
            onClick={() => setFormOpen((value) => !value)}
            className={`inline-flex min-h-7 items-center gap-1 border px-2 py-1 text-[11px] font-bold transition sm:min-h-8 sm:px-2.5 sm:text-xs ${controlRadiusClass(theme)} ${primaryButtonClasses(theme)}`}
          >
            <KeyRound size={12} aria-hidden="true" />
            {formOpen ? '收起' : '输入密码解锁'}
          </button>
        </div>
      </div>
      {formOpen && (
        <KanaR18UnlockForm
          theme={theme}
          compact
          idPrefix="kana-r18-banner"
          onUnlocked={() => setFormOpen(false)}
        />
      )}
    </aside>
  );
}

export function KanaR18KeySettingsSection({
  theme,
  idPrefix = 'kana-r18-settings',
}: {
  theme: Theme;
  idPrefix?: string;
}) {
  const state = useKanaR18LockState();

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      data-kana-r18-settings="true"
      className={`rounded-lg border p-3 ${
        isNightTheme(theme)
          ? 'border-gray-700 bg-white/5'
          : 'border-stone-300 bg-white/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${idPrefix}-heading`} className="flex items-center gap-1.5 text-sm font-bold">
          {state.unlocked ? <LockOpen size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
          加奈 R18 内容密钥
        </h3>
        <span
          data-kana-r18-status={state.unlocked ? 'unlocked' : 'locked'}
          className="rounded-full border border-current/25 px-2 py-0.5 text-[11px] font-bold"
        >
          {state.unlocked ? (state.remembered ? '已解锁（已记住）' : '已解锁（本次会话）') : '已锁定'}
        </span>
      </div>
      <p className="mt-1 text-xs opacity-70">
        《加奈～欢迎回来～》中的 7 篇章节共 9 处 R18 片段已通过密钥加密。在此解锁后，全站加奈 R18 正文与语音均可直接阅读播放。
      </p>
      {state.unlocked ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-kana-r18-relock="true"
            onClick={() => lockKanaR18()}
            className={`inline-flex min-h-9 items-center gap-1.5 border px-3 py-1.5 text-xs font-bold transition ${controlRadiusClass(theme)} ${secondaryButtonClasses(theme)}`}
          >
            <Lock size={13} aria-hidden="true" />
            重新锁定加奈 R18 内容
          </button>
        </div>
      ) : (
        <KanaR18UnlockForm theme={theme} compact idPrefix={idPrefix} />
      )}
    </section>
  );
}

export function KanaR18HomeBanner({ theme }: { theme: Theme }) {
  const state = useKanaR18LockState();
  const [expanded, setExpanded] = useState(false);

  return (
    <aside
      data-kana-r18-home-banner={state.unlocked ? 'unlocked' : 'locked'}
      className={`mb-2.5 border px-2.5 py-1.5 text-xs leading-snug sm:mb-4 sm:px-3.5 sm:py-2.5 sm:leading-relaxed ${cardRadiusClass(theme)} ${surfaceClasses(theme)}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {state.unlocked ? (
            <LockOpen size={14} aria-hidden="true" className="shrink-0" />
          ) : (
            <Lock size={14} aria-hidden="true" className="shrink-0" />
          )}
          <span className="truncate sm:hidden">
            {state.unlocked ? '加奈 R18 内容已解锁' : '加奈 R18 已加密'}
          </span>
          <span className="hidden sm:inline">
            {state.unlocked
              ? '《加奈～欢迎回来～》R18 内容已解锁（7 篇章节共 9 处加密片段可直接阅读）。'
              : '《加奈～欢迎回来～》中的 R18 内容已启用密钥加密，输入访问密码即可解锁完整正文与语音。'}
          </span>
        </div>
        {state.unlocked ? (
          <button
            type="button"
            data-kana-r18-relock="true"
            onClick={() => lockKanaR18()}
            className={`inline-flex min-h-7 shrink-0 items-center gap-1 border px-2 py-1 text-[11px] font-bold transition sm:min-h-8 sm:px-2.5 sm:text-xs ${controlRadiusClass(theme)} ${secondaryButtonClasses(theme)}`}
          >
            <Lock size={12} aria-hidden="true" />
            重新锁定
          </button>
        ) : (
          <button
            type="button"
            data-kana-r18-home-toggle="true"
            onClick={() => setExpanded((value) => !value)}
            className={`inline-flex min-h-7 shrink-0 items-center gap-1 border px-2 py-1 text-[11px] font-bold transition sm:min-h-8 sm:px-2.5 sm:text-xs ${controlRadiusClass(theme)} ${primaryButtonClasses(theme)}`}
          >
            <KeyRound size={12} aria-hidden="true" />
            <span className="sm:hidden">{expanded ? '收起' : '密码解锁'}</span>
            <span className="hidden sm:inline">{expanded ? '收起输入框' : '输入密码解锁'}</span>
          </button>
        )}
      </div>
      {!state.unlocked && expanded && (
        <KanaR18UnlockForm
          theme={theme}
          compact
          idPrefix="kana-r18-home"
          onUnlocked={() => setExpanded(false)}
        />
      )}
    </aside>
  );
}
