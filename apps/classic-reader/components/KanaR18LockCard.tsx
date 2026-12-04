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

function surfaceClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-400/40 bg-slate-950/75 text-slate-100';
  }
  if (isNightTheme(theme)) {
    return 'border-amber-500/40 bg-slate-900/80 text-gray-100';
  }
  if (theme === 'green') {
    return 'border-[#5a8b64] bg-[#d6ead3]/85 text-[#143d1d]';
  }
  if (theme === 'paper') {
    return 'border-[#c2ad8e] bg-[#f7efdf]/90 text-[#4a3b2a]';
  }
  return 'border-amber-300 bg-amber-50/85 text-stone-900';
}

function inputClasses(theme: Theme): string {
  if (isNightTheme(theme)) {
    return 'border-gray-600 bg-black/40 text-gray-100 placeholder:text-gray-400 focus:border-amber-400';
  }
  if (theme === 'green') {
    return 'border-[#64966e] bg-white/85 text-[#143d1d] placeholder:text-[#4e6f54] focus:border-[#2e7d32]';
  }
  if (theme === 'paper') {
    return 'border-[#bda684] bg-white/85 text-[#4a3b2a] placeholder:text-[#8c785c] focus:border-[#8a6a3f]';
  }
  return 'border-stone-300 bg-white text-stone-900 placeholder:text-stone-400 focus:border-amber-600';
}

function primaryButtonClasses(theme: Theme): string {
  if (theme === 'frost') {
    return 'border-cyan-300/70 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30';
  }
  if (isNightTheme(theme)) {
    return 'border-amber-500/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30';
  }
  if (theme === 'green') {
    return 'border-[#2e7d32] bg-[#2e7d32] text-white hover:bg-[#1b5e20]';
  }
  if (theme === 'paper') {
    return 'border-[#7c5c33] bg-[#7c5c33] text-[#fdf8ee] hover:bg-[#624624]';
  }
  return 'border-amber-700 bg-amber-700 text-white hover:bg-amber-800';
}

function secondaryButtonClasses(theme: Theme): string {
  if (isNightTheme(theme)) {
    return 'border-gray-600 bg-white/5 text-gray-200 hover:bg-white/10';
  }
  return 'border-current/30 bg-white/50 text-current hover:bg-white/80';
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
    <form onSubmit={handleSubmit} className={compact ? 'mt-2 space-y-2' : 'mt-3 space-y-2.5'} data-kana-r18-form="true">
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="relative min-w-0 flex-1 basis-44">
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
            className={`w-full rounded-lg border py-2 pl-3 pr-9 text-sm outline-none transition ${inputClasses(theme)}`}
          />
          <button
            type="button"
            onClick={() => setShowPassphrase((value) => !value)}
            aria-label={showPassphrase ? '隐藏密码' : '显示密码'}
            title={showPassphrase ? '隐藏密码' : '显示密码'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 opacity-70 hover:opacity-100"
          >
            {showPassphrase ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
          </button>
        </div>
        <button
          type="submit"
          disabled={submitting || state.checking || !passphrase.trim()}
          data-kana-r18-submit="true"
          className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${primaryButtonClasses(theme)}`}
        >
          <KeyRound size={14} aria-hidden="true" />
          {submitting || state.checking ? '验证密钥中…' : '解锁 R18 内容'}
        </button>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 text-xs opacity-80 select-none">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          data-kana-r18-remember="true"
          className="h-3.5 w-3.5 rounded accent-amber-600"
        />
        <span>在当前浏览器记住解锁状态（不勾选则关闭标签页后自动重新锁定）</span>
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
      className={`my-5 rounded-xl border p-4 shadow-sm transition ${surfaceClasses(theme)} ${
        focused ? 'ring-2 ring-amber-400' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-2.5 py-0.5 text-[11px] font-bold">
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
        className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${surfaceClasses(theme)}`}
      >
        <div className="flex items-center gap-2">
          <LockOpen size={14} aria-hidden="true" className="shrink-0" />
          <span>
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
          className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${secondaryButtonClasses(theme)}`}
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
      className={`mb-3 rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${surfaceClasses(theme)}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
          <span>
            本篇包含 <strong>{sceneCount}</strong> 处《加奈～欢迎回来～》R18 加密片段（共 {lockedLineCount} 段正文）；默认隐藏加密片段，可正常阅读全年龄剧情。
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onJumpToFirstLocked && (
            <button
              type="button"
              onClick={onJumpToFirstLocked}
              className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${secondaryButtonClasses(theme)}`}
            >
              定位加密片段
            </button>
          )}
          <button
            type="button"
            data-kana-r18-banner-toggle="true"
            onClick={() => setFormOpen((value) => !value)}
            className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${primaryButtonClasses(theme)}`}
          >
            <KeyRound size={12} aria-hidden="true" />
            {formOpen ? '收起输入框' : '输入密码解锁'}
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
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${secondaryButtonClasses(theme)}`}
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
      className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${surfaceClasses(theme)}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {state.unlocked ? (
            <LockOpen size={14} aria-hidden="true" className="shrink-0" />
          ) : (
            <Lock size={14} aria-hidden="true" className="shrink-0" />
          )}
          <span>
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
            className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${secondaryButtonClasses(theme)}`}
          >
            <Lock size={12} aria-hidden="true" />
            重新锁定
          </button>
        ) : (
          <button
            type="button"
            data-kana-r18-home-toggle="true"
            onClick={() => setExpanded((value) => !value)}
            className={`inline-flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${primaryButtonClasses(theme)}`}
          >
            <KeyRound size={12} aria-hidden="true" />
            {expanded ? '收起输入框' : '输入密码解锁'}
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
