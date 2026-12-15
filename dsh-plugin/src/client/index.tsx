import React, {
  Component,
  Fragment,
  useSyncExternalStore,
} from "react";
import type { Context as ClientContext } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-api-remotes/client";
import type {} from "@deepseek-ai/dsh-client-locale/client";
import type {} from "@deepseek-ai/dsh-client-ui-sidebar-right/client";
import type {} from "@deepseek-ai/dsh-client-ui-session/client";
import type {} from "@deepseek-ai/dsh-client-ui-slots";

import { PACKAGE_NAME } from "../shared/remote-contract.ts";
import { TYPERT_REMOTE } from "../shared/remote.ts";
import type { PreviewSignal } from "../shared/types.ts";
import { resolveUiLocale, tUi, type UiLocale } from "./i18n.ts";
import { OilSlideIcon } from "./icons.tsx";
import { OilSlideTab } from "./OilSlideTab.tsx";
import { releasePluginCss, remountPluginCss } from "./pluginCss.ts";
import { createOilSlideClientFace, readCtxService, type OilSlideClientFace } from "./rpc.ts";
import { watchPreview } from "./previewWatcher.ts";
import "./styles.css";

const TAB_ID = PACKAGE_NAME;
const TAB_KIND = "oil-slide";

interface LocaleStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => UiLocale;
}

function createLocaleStore(ctx: ClientContext): LocaleStore {
  const readLocale = (): UiLocale => {
    try {
      const runtime = readCtxService(ctx, "locale") as
        | { getSnapshot?: () => { active?: string }; getLocale?: () => { active?: string } }
        | undefined;
      const active = runtime?.getSnapshot?.()?.active ?? runtime?.getLocale?.()?.active;
      return resolveUiLocale(active);
    } catch {
      return resolveUiLocale();
    }
  };

  return {
    subscribe: (listener) => {
      try {
        const runtime = readCtxService(ctx, "locale") as
          | { subscribe?: (fn: () => void) => () => void }
          | undefined;
        if (typeof runtime?.subscribe === "function") {
          return runtime.subscribe(listener);
        }
      } catch {
        // Fallback when locale runtime is unavailable.
      }
      return () => {};
    },
    getSnapshot: readLocale,
  };
}

interface RemoteReadyStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => number;
  bump: () => void;
}

interface PreviewSignalStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => PreviewSignal | null;
  publish: (signal: PreviewSignal) => void;
}

function createPreviewSignalStore(): PreviewSignalStore {
  let latest: PreviewSignal | null = null;
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => latest,
    publish: (signal) => {
      latest = signal;
      for (const listener of listeners) listener();
    },
  };
}

function createRemoteReadyStore(): RemoteReadyStore {
  let tick = 0;
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => tick,
    bump: () => {
      tick += 1;
      for (const listener of listeners) listener();
    },
  };
}

interface SidebarTabBodyProps {
  sessionId?: string;
  useSessions?: <T>(selector: (state: { byId: Record<string, { cwd?: string }> }) => T) => T;
  useTabInfo?: () => {
    tab: {
      actions: {
        bindCommands: (commands: { refresh?: () => void }) => () => void;
        openResource: (address: string) => void;
      };
    };
  };
  face: OilSlideClientFace;
  localeStore: LocaleStore;
  remoteReadyStore: RemoteReadyStore;
  previewSignalStore: PreviewSignalStore;
}

function OilSlideGuideIcon(props: { size?: number; className?: string }) {
  return <OilSlideIcon size={props.size ?? 18} className={props.className} />;
}

function OilSlideTabTitle() {
  return (
    <span className="oil-slide-title-chip">
      <OilSlideIcon size={15} />
      <span>Oil Slide</span>
    </span>
  );
}

interface ErrorBoundaryProps {
  locale: UiLocale;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
  retryKey: number;
}

const reactModule = React as unknown as
  | { Component?: typeof Component; default?: { Component?: typeof Component } }
  | undefined;

const ResolvedReactComponent: typeof Component | undefined =
  typeof Component === "function"
    ? Component
    : typeof reactModule?.Component === "function"
      ? reactModule.Component
      : typeof reactModule?.default?.Component === "function"
        ? reactModule.default.Component
        : undefined;

const BaseComponent = (ResolvedReactComponent ??
  (class {} as unknown as typeof Component));

class OilSlideErrorBoundary extends BaseComponent<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null, retryKey: 0 };

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }

  override componentDidCatch(error: unknown): void {
    // Keep error visible in DevTools without letting DSH SlotCore silently abdicate to blank white.
    if (typeof console !== "undefined" && typeof console.error === "function") {
      console.error("[dsh-oil-slide] Panel render error:", error);
    }
  }

  override render() {
    if (this.state.error !== null) {
      const isEn = this.props.locale === "en";
      return (
        <div className="os-workspace os-error-stage" data-testid="oil-slide-error-boundary">
          <div className="os-error-card">
            <p className="os-error-title">
              {isEn ? "Oil Slide preview hit a render error" : "Oil Slide 预览遇到渲染异常"}
            </p>
            <p className="os-error-detail">
              {this.state.error.message || String(this.state.error)}
            </p>
            <button
              type="button"
              className="os-btn-primary os-btn-sm"
              onClick={() =>
                this.setState((prev) => ({ error: null, retryKey: prev.retryKey + 1 }))
              }
            >
              {isEn ? "Reload preview" : "重新加载预览"}
            </button>
          </div>
        </div>
      );
    }
    return <Fragment key={this.state.retryKey}>{this.props.children}</Fragment>;
  }
}

function OilSlideTabContent({
  sessionId,
  cwd,
  tabInfo,
  face,
  locale,
  remoteReadyTick,
  previewSignal,
}: {
  sessionId?: string;
  cwd?: string;
  tabInfo?: ReturnType<NonNullable<SidebarTabBodyProps["useTabInfo"]>>;
  face: OilSlideClientFace;
  locale: UiLocale;
  remoteReadyTick: number;
  previewSignal: PreviewSignal | null;
}) {
  return (
    <OilSlideTab
      key={JSON.stringify([sessionId, cwd])}
      face={face}
      locale={locale}
      remoteReadyTick={remoteReadyTick}
      previewSignal={previewSignal}
      sessionId={sessionId}
      workspaceRoot={cwd}
      onBindRefresh={
        tabInfo?.tab?.actions?.bindCommands
          ? (fn) => tabInfo.tab.actions.bindCommands({ refresh: fn })
          : undefined
      }
      onOpenResource={
        tabInfo?.tab?.actions?.openResource
          ? (address) => tabInfo.tab.actions.openResource(address)
          : undefined
      }
    />
  );
}

function OilSlideTabWithHooks(
  props: Omit<SidebarTabBodyProps, "useSessions" | "useTabInfo"> & {
    useSessions: NonNullable<SidebarTabBodyProps["useSessions"]>;
    useTabInfo: NonNullable<SidebarTabBodyProps["useTabInfo"]>;
    locale: UiLocale;
    remoteReadyTick: number;
    previewSignal: PreviewSignal | null;
  },
) {
  const tabInfo = props.useTabInfo();
  const cwd = props.useSessions((sessions) =>
    props.sessionId !== undefined ? sessions?.byId?.[props.sessionId]?.cwd : undefined,
  );
  return (
    <OilSlideTabContent
      sessionId={props.sessionId}
      cwd={cwd}
      tabInfo={tabInfo}
      face={props.face}
      locale={props.locale}
      remoteReadyTick={props.remoteReadyTick}
      previewSignal={props.previewSignal}
    />
  );
}

function OilSlideTabWithSessionsOnly(
  props: Omit<SidebarTabBodyProps, "useSessions" | "useTabInfo"> & {
    useSessions: NonNullable<SidebarTabBodyProps["useSessions"]>;
    locale: UiLocale;
    remoteReadyTick: number;
    previewSignal: PreviewSignal | null;
  },
) {
  const cwd = props.useSessions((sessions) =>
    props.sessionId !== undefined ? sessions?.byId?.[props.sessionId]?.cwd : undefined,
  );
  return (
    <OilSlideTabContent
      sessionId={props.sessionId}
      cwd={cwd}
      face={props.face}
      locale={props.locale}
      remoteReadyTick={props.remoteReadyTick}
      previewSignal={props.previewSignal}
    />
  );
}

function OilSlideTabWithTabInfoOnly(
  props: Omit<SidebarTabBodyProps, "useSessions" | "useTabInfo"> & {
    useTabInfo: NonNullable<SidebarTabBodyProps["useTabInfo"]>;
    locale: UiLocale;
    remoteReadyTick: number;
    previewSignal: PreviewSignal | null;
  },
) {
  const tabInfo = props.useTabInfo();
  return (
    <OilSlideTabContent
      sessionId={props.sessionId}
      tabInfo={tabInfo}
      face={props.face}
      locale={props.locale}
      remoteReadyTick={props.remoteReadyTick}
      previewSignal={props.previewSignal}
    />
  );
}

function OilSlideTabBody({
  sessionId,
  useSessions,
  useTabInfo,
  face,
  localeStore,
  remoteReadyStore,
  previewSignalStore,
}: SidebarTabBodyProps) {
  const locale = useSyncExternalStore(
    localeStore.subscribe,
    localeStore.getSnapshot,
  );
  const remoteReadyTick = useSyncExternalStore(
    remoteReadyStore.subscribe,
    remoteReadyStore.getSnapshot,
  );
  const previewSignal = useSyncExternalStore(
    previewSignalStore.subscribe,
    previewSignalStore.getSnapshot,
  );

  let content: React.ReactNode;
  if (useSessions !== undefined && useTabInfo !== undefined) {
    content = (
      <OilSlideTabWithHooks
        sessionId={sessionId}
        useSessions={useSessions}
        useTabInfo={useTabInfo}
        face={face}
        localeStore={localeStore}
        remoteReadyStore={remoteReadyStore}
        previewSignalStore={previewSignalStore}
        locale={locale}
        remoteReadyTick={remoteReadyTick}
        previewSignal={previewSignal}
      />
    );
  } else if (useSessions !== undefined) {
    content = (
      <OilSlideTabWithSessionsOnly
        sessionId={sessionId}
        useSessions={useSessions}
        face={face}
        localeStore={localeStore}
        remoteReadyStore={remoteReadyStore}
        previewSignalStore={previewSignalStore}
        locale={locale}
        remoteReadyTick={remoteReadyTick}
        previewSignal={previewSignal}
      />
    );
  } else if (useTabInfo !== undefined) {
    content = (
      <OilSlideTabWithTabInfoOnly
        sessionId={sessionId}
        useTabInfo={useTabInfo}
        face={face}
        localeStore={localeStore}
        remoteReadyStore={remoteReadyStore}
        previewSignalStore={previewSignalStore}
        locale={locale}
        remoteReadyTick={remoteReadyTick}
        previewSignal={previewSignal}
      />
    );
  } else {
    content = (
      <OilSlideTabContent
        sessionId={sessionId}
        face={face}
        locale={locale}
        remoteReadyTick={remoteReadyTick}
        previewSignal={previewSignal}
      />
    );
  }

  if (typeof ResolvedReactComponent === "function") {
    return (
      <OilSlideErrorBoundary key={sessionId ?? "default"} locale={locale}>
        {content}
      </OilSlideErrorBoundary>
    );
  }
  return content;
}

export const inject = [
  "slots",
  "sidebarRight",
  "sidebarRightTabs",
  "remote",
];

export function apply(ctx: ClientContext): void {
  const localeStore = createLocaleStore(ctx);
  const remoteReadyStore = createRemoteReadyStore();
  const previewSignalStore = createPreviewSignalStore();
  const face = createOilSlideClientFace(ctx);

  ctx.effect(() => {
    remountPluginCss();
    return () => {
      releasePluginCss();
    };
  }, `${PACKAGE_NAME}: css`);

  if (typeof ctx.sidebarRightTabs?.register === "function") {
    ctx.effect(
      () =>
        ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          priority: "extension",
          keepMounted: true,
          title: () => "Oil Slide",
          guide: [
            {
              id: "oil-slide",
              order: 25,
              title: () => "Oil Slide",
              description: () => tUi(localeStore.getSnapshot(), "guideDesc"),
              icon: OilSlideGuideIcon,
            },
          ],
        }),
      `${PACKAGE_NAME}: tab-type`,
    );
  }

  const slots = readCtxService(ctx, "slots") as
    | {
        inject?: (slotName: string, setup: () => () => void) => () => void;
        register?: (spec: Record<string, unknown>, component: unknown) => () => void;
      }
    | undefined;

  if (typeof slots?.inject === "function" && typeof slots?.register === "function") {
    const injectSlot = slots.inject.bind(slots);
    const registerSlot = slots.register.bind(slots);
    const BoundOilSlideTabBody = (props: Partial<SidebarTabBodyProps>) => (
      <OilSlideTabBody
        {...props}
        face={props.face ?? face}
        localeStore={props.localeStore ?? localeStore}
        remoteReadyStore={props.remoteReadyStore ?? remoteReadyStore}
        previewSignalStore={props.previewSignalStore ?? previewSignalStore}
      />
    );
    ctx.effect(
      () =>
        injectSlot("sidebar.right.pane.tab", () =>
          registerSlot(
            {
              name: "sidebar.right.pane.tab",
              key: TAB_ID,
              inject: () => ({ face, localeStore, remoteReadyStore, previewSignalStore }),
            },
            BoundOilSlideTabBody,
          ),
        ),
      `${PACKAGE_NAME}: tab-body`,
    );

    ctx.effect(
      () =>
        injectSlot("sidebar.right.pane.tab.title", () =>
          registerSlot(
            {
              name: "sidebar.right.pane.tab.title",
              key: TAB_ID,
            },
            OilSlideTabTitle,
          ),
        ),
      `${PACKAGE_NAME}: tab-title`,
    );
  }

  ctx.effect(async () => {
    const remote = readCtxService(ctx, "remote") as
      | { $mount?: (contribution: unknown) => Promise<() => Promise<void> | void> }
      | undefined;
    if (typeof remote?.$mount !== "function") {
      return () => {};
    }
    const disposeRemote = await remote.$mount(TYPERT_REMOTE);
    if ((ctx.fiber?.state ?? 0) >= 5) {
      await disposeRemote();
      return () => {};
    }
    remoteReadyStore.bump();

    const controller = new AbortController();
    void watchPreview(face, controller.signal, signal => {
      previewSignalStore.publish(signal);
      try {
        ctx.sidebarRight?.openTab(TAB_KIND);
      } catch {
        // No session mounted yet.
      }
    });

    return async () => {
      controller.abort();
      await disposeRemote();
    };
  }, `${PACKAGE_NAME}: remote`);
}
