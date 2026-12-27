import type { CSSProperties, ReactNode } from "react";
import type { FileGlyphKind } from "../lib/utils";

export type IconName =
  | "files"
  | "search"
  | "project"
  | "settings"
  | "sun"
  | "moon"
  | "info"
  | "close"
  | "minimize"
  | "maximize"
  | "restore"
  | "save"
  | "build"
  | "run"
  | "chevronRight"
  | "chevronDown"
  | "chevronUp"
  | "folder"
  | "folderOpen"
  | "newFile"
  | "newFolder"
  | "refresh"
  | "collapse"
  | "more"
  | "rename"
  | "trash"
  | "external"
  | "terminal"
  | "checkCircle"
  | "xCircle"
  | "errorCircle"
  | "warning"
  | "infoCircle"
  | "arrowRight"
  | "plus"
  | "minus"
  | "clock"
  | "code"
  | "chip"
  | "panel"
  | "copy"
  | "command";

/**
 * A single family of hand-drawn interface icons. Every glyph is authored here
 * as a small SVG path set: no icon fonts, no emoji, no third-party icon pack.
 */
const glyphs: Record<IconName, ReactNode> = {
  files: (
    <>
      <path d="M3.2 7.4c-.1-1.1.8-1.9 1.9-1.9h4.2c.6 0 1 .3 1.4.7L12 7.7h6.9c1.1 0 1.9.8 1.9 1.9v8c0 1.1-.8 1.9-1.9 1.9H5.1c-1.1 0-1.9-.8-1.9-1.9V7.4Z" />
      <path d="M7.3 11.8c2-.2 4 0 5.8-.1M7.2 15.2c2-.1 4.7.1 7.3 0" />
    </>
  ),
  search: (
    <>
      <path d="M10.6 4.1C7.1 4 4.2 6.8 4.1 10.3 4 13.9 6.9 16.8 10.4 16.8c3.6 0 6.5-2.9 6.5-6.4 0-3.5-2.8-6.3-6.3-6.3Z" />
      <path d="M15.3 15.5c1.9 1.8 3.7 3.5 5.5 5.3" />
    </>
  ),
  project: (
    <>
      <path d="M5.1 3.7c3.3-.2 7 .1 10.3-.1 1.3 0 2.1.8 2.1 2.1l-.2 12.9c-1.7.3-4.6 0-7.7.2l-4.3-.1c-1.1 0-1.8-.8-1.8-1.9l.1-11.5c0-1 .6-1.6 1.5-1.6Z" />
      <path d="M7 8.1h3.2V11H7V8.1ZM10.2 9.5h3.3M13.4 7.9l3.4.2M13.5 11.2h3.1M7.1 14.8l9.5-.1" />
      <circle cx="15" cy="14.8" r="1.25" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7.2c2.1-.1 4.1 0 6.1-.1M12.1 7.1c2.3 0 4.9.1 7.8-.1M4.1 12c2.6-.2 5.5 0 8.6-.1M15 12c1.6 0 3.3 0 5-.1M4 16.8c2.1-.1 3.6 0 5.3-.1M11.5 16.7c2.7.1 5.4-.1 8.5 0" />
      <path d="M7.6 7.2c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2ZM13.3 12c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2ZM6.7 16.8c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2Z" />
    </>
  ),
  sun: (
    <>
      <path d="M12 7.8c2.4 0 4.3 1.9 4.2 4.3 0 2.3-1.9 4.1-4.2 4.1-2.4 0-4.2-1.9-4.2-4.2 0-2.3 1.9-4.2 4.2-4.2Z" />
      <path d="M12 2.9v2M12 19.1v2M2.9 12h2M19.1 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </>
  ),
  moon: (
    <path d="M19.5 14.8c-1.7 3.3-5.2 5.3-8.9 4.7-3.9-.6-6.8-4-6.5-7.9.2-3.3 2.3-6.2 5.4-7.4.5-.2 1 .3.8.8-1.5 4.4 1.3 9.1 5.9 9.6.6.1.9.7.5 1.2-.4.6-1.1 1.2-1.7 1.7" />
  ),
  info: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M12 10.8c0 2 .1 4 0 5.5M12 7.7v.4" />
    </>
  ),
  close: <path d="M6 6c3 3 6.4 6.6 12.3 12.1M18 6.2c-3 3.2-6.7 6.6-11.9 11.9" />,
  minimize: <path d="M6 12.3c3-.1 6.7.1 12.2-.1" />,
  maximize: (
    <path d="M6.3 6.2c2.5-.2 6.5.1 11.5 0 .2 2.8 0 7.3 0 11.6-2.7.2-7.4-.1-11.6 0-.1-3 .2-7.6.1-11.6Z" />
  ),
  restore: (
    <>
      <path d="M8.1 8.1c2.6-.2 6.3 0 9.5-.1.2 2.8 0 6.2 0 9.5-2.9.2-6.3 0-9.5.1-.2-3 .1-6.3 0-9.5Z" />
      <path d="M5.5 15.3c-.2-3 .1-6 0-9.2 0-.5.4-.8.9-.8l8.4-.1" />
    </>
  ),
  save: (
    <>
      <path d="M4.4 5.2c-.1-.6.4-1 1-1h10.8c.4 0 .8.2 1.1.6l2.6 2.6c.3.3.4.7.3 1.1L20 18.7c-.1.6-.5 1-1.1 1l-13.6.1c-.6-.1-1-.5-1-1.1V5.2Z" />
      <path d="M7.7 4.5l-.1 4.2c1.9.1 4.5-.1 7.2 0V4.5M7.4 19.4v-5.8c2.6-.1 5.6.1 8.9 0v5.9" />
    </>
  ),
  build: (
    <>
      <path d="M5.3 18.8l8-8c.5-.4 1.1-.4 1.5 0 .5.4.5 1 .1 1.5l-8 7.9c-.6.5-1.2.2-1.6-.2-.4-.4-.5-.7 0-1.2Z" />
      <path d="M11.4 7.8l2.8-2.7c.9-.8 1.8-.8 2.6-.2l1.4-1.3 2.3 2.2-1.6 1.6c.7.8.7 1.8-.1 2.6l-2.8 2.8c-1.5-1.6-3-3.4-4.6-5Z" />
    </>
  ),
  run: (
    <path
      d="M7.1 4.9c2.9 1.6 6.3 3.5 11.1 6.9-4.6 2.8-8.2 5.2-11.2 7.1-.4.2-.8-.1-.8-.6.2-4.7 0-8.6.1-13 0-.3.4-.6.8-.4Z"
      fill="currentColor"
      strokeWidth="1.25"
    />
  ),
  chevronRight: (
    <path d="M9 5.8c1.9 2 3.8 4 5.6 6.1-1.7 2.1-3.7 4.2-5.5 6.2" />
  ),
  chevronDown: (
    <path d="M5.8 9c2.2 1.8 4.2 3.6 6.2 5.5 2-1.8 4.1-3.7 6.2-5.4" />
  ),
  chevronUp: (
    <path d="M5.8 15c2.2-1.8 4.2-3.6 6.2-5.5 2 1.8 4.1 3.7 6.2 5.4" />
  ),
  folder: (
    <path d="M3.5 7.2c0-.9.7-1.6 1.6-1.6h4.1c.6 0 1 .2 1.4.6L11.9 7.6h6.9c1 0 1.7.8 1.7 1.7l-.1 8.3c0 1-.7 1.7-1.7 1.7H5.2c-.9 0-1.7-.7-1.7-1.7V7.2Z" />
  ),
  folderOpen: (
    <>
      <path d="M3.5 7.2c0-.9.7-1.6 1.6-1.6h4.1c.6 0 1 .2 1.4.6l1.3 1.4h6.9c1 0 1.7.8 1.7 1.7v2H5.8L3.5 17.8V7.2Z" />
      <path d="M5.9 11.3h15L18.7 19c-.1.6-.6 1-1.2 1H5.5c-.7 0-1.2-.5-1.1-1.2l1.5-7.5Z" />
    </>
  ),
  newFile: (
    <>
      <path d="M6.2 3.6l7.2-.1 5 5-.2 9.8c-.1.7-.6 1.2-1.4 1.2H6.5c-.7 0-1.3-.6-1.3-1.4V5.2c0-.9.3-1.5 1-1.6Z" />
      <path d="M13.3 3.8v4.7h4.9M11.8 11.4l-.1 5.3M9.2 14.1l5.1-.1" />
    </>
  ),
  newFolder: (
    <>
      <path d="M3.5 7.2c0-.9.7-1.6 1.6-1.6h4.1c.6 0 1 .2 1.4.6l1.3 1.4h6.9c1 0 1.7.8 1.7 1.7l-.1 8.3c0 1-.7 1.7-1.7 1.7H5.2c-.9 0-1.7-.7-1.7-1.7V7.2Z" />
      <path d="M12.1 10.9v5.6M9.3 13.7h5.6" />
    </>
  ),
  refresh: (
    <path d="M19.4 10.1c-.7-3.3-3.5-5.7-7.1-5.8-3.2-.1-5.9 1.5-7.4 4.1M4.6 5.1l.3 3.6 3.5-.3M4.5 13.7c.9 3.3 3.7 5.8 7.4 5.9 3.2.1 6-1.6 7.5-4.3M19.6 18.8l-.3-3.6-3.5.3" />
  ),
  collapse: (
    <path d="M9 4.6v4.5H4.6M15 4.6v4.5h4.4M9 19.4V15H4.6M15 19.4V15h4.4" />
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  rename: (
    <>
      <path d="M5.1 18.8c.4-2.2 1-4.6 1.6-6.4l8.4-8.3c.6-.6 1.4-.6 2 0l2.7 2.7c.6.6.6 1.3 0 2l-8.2 8.3c-1.9.6-4.2 1.2-6.5 1.7Z" />
      <path d="M13.3 5.8l4.8 4.8M6.9 12.4l4.8 4.7" />
    </>
  ),
  trash: (
    <>
      <path d="M4.2 7.2c4.2-.1 11.6.1 15.6-.1M9.1 7.1c-.1-1.1.2-2.6 1.2-2.8h3.3c.9.2 1.2 1.5 1.2 2.8M6.4 7.5c.4 3.9.5 7.6 1 11.2.1.6.5.9 1.1.9h7.1c.6 0 1-.3 1.1-1 .5-3.6.6-7.2 1-11M10 10.8c.1 2.4.2 4.9.2 6.5M14.1 10.8c-.1 2.4-.2 4.6-.3 6.6" />
    </>
  ),
  external: (
    <>
      <path d="M13.4 4.3l6.4-.1-.1 6.3M19.3 4.7C16.1 7.9 12.8 11.2 9.8 14.1M8.2 6.5H5.1c-.8 0-1.3.5-1.3 1.3v10.5c0 .8.5 1.3 1.3 1.3h10.7c.8 0 1.3-.5 1.3-1.3v-3.1" />
    </>
  ),
  terminal: (
    <>
      <path d="M3.8 5.5c4.5-.1 11.6.1 16.3 0 .4 0 .7.3.7.8l-.1 11.3c0 .5-.3.9-.9.9H4.2c-.5 0-.8-.4-.8-.9V6.3c0-.5.1-.8.4-.8Z" />
      <path d="M7 9.1c1 .9 1.8 1.7 2.7 2.7-.9.9-1.8 1.7-2.7 2.6M11.6 14.5c1.6-.1 3 .1 4.5 0" />
    </>
  ),
  checkCircle: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M7.7 12.1c1.3 1.3 2.4 2.6 3.4 3.8 1.8-2.8 3.7-5.3 5.6-7.5" />
    </>
  ),
  xCircle: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M8.6 8.6c2.2 2.1 4.6 4.7 6.8 6.8M15.4 8.6c-2.1 2.3-4.5 4.6-6.8 6.8" />
    </>
  ),
  errorCircle: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M12 7.7v5.8M12 16.6v.2" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4.1c.4 0 .7.2.9.6l7.2 12.9c.3.6-.1 1.4-.9 1.4H4.8c-.8 0-1.3-.7-.9-1.4l7.2-12.9c.2-.4.5-.6.9-.6Z" />
      <path d="M12 9.2v4.8M12 16.8v.2" />
    </>
  ),
  infoCircle: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M12 10.8c0 2 .1 4 0 5.5M12 7.7v.2" />
    </>
  ),
  arrowRight: (
    <path d="M4.6 12.1c4.3-.2 8.6.1 14.6 0M14.8 7.6c1.5 1.5 2.9 2.9 4.4 4.4-1.6 1.5-3.1 3-4.6 4.5" />
  ),
  plus: <path d="M12 5.3v13.4M5.3 12h13.4" />,
  minus: <path d="M5.3 12h13.4" />,
  clock: (
    <>
      <path d="M12 3.9c4.4-.1 8 3.4 8.1 7.8.1 4.5-3.4 8.2-7.9 8.3-4.5.1-8.2-3.4-8.3-7.9C3.8 7.6 7.4 4 12 3.9Z" />
      <path d="M12 7.5c0 3 .1 4.4 0 4.9l3.1 1.8" />
    </>
  ),
  code: (
    <>
      <path d="M8.6 5.2 3.8 10.7l5.1 5.6M15.4 5.1l4.8 5.5-4.7 5.8" />
      <path d="M13.7 4.5c-1.1 3.7-2.3 7.8-3.4 11.6" />
    </>
  ),
  chip: (
    <>
      <path d="M7.2 7c3.1-.2 6.4 0 9.6-.1.4 3.2.3 6.6.2 9.8-3.2.2-6.6 0-9.8.1-.2-3.3-.1-6.5 0-9.8Z" />
      <path d="M9.8 3.7v3.1M14.1 3.8v2.9M9.9 16.8v3.1M14.2 16.7v3.1M3.8 9.7h3.2M3.8 14h3.2M16.9 9.8h3.2M16.8 14.1h3.2" />
    </>
  ),
  panel: (
    <>
      <path d="M4.2 5.5c4.5-.1 11.6.1 15.5 0 .4 4.2.3 8.8.2 13-.4.4-11.6.1-15.7.1-.3-4.2-.2-8.8 0-13.1Z" />
      <path d="M4.3 14.2c4.4-.1 10.9.1 15.4-.1" />
    </>
  ),
  copy: (
    <>
      <path d="M8.3 8.1h10.2c.5 0 .9.4.9.9v10c0 .5-.4.9-.9.9H8.3c-.5 0-.9-.4-.9-.9v-10c0-.5.4-.9.9-.9Z" />
      <path d="M5.7 15.2c-.3-3.1-.1-6.5 0-9.9 0-.6.4-1 1-1h9.5" />
    </>
  ),
  command: (
    <path d="M9.1 9.1h5.8v5.8H9.1V9.1ZM9.1 9.1c0-2-1.3-3.2-2.7-3.2-1.2 0-2.2.8-2.2 2 0 1.2.9 1.9 2.1 1.9h2.8ZM14.9 9.1c0-2 1.3-3.2 2.7-3.2 1.2 0 2.2.8 2.2 2 0 1.2-.9 1.9-2.1 1.9h-2.8ZM9.1 14.9c0 2-1.3 3.2-2.7 3.2-1.2 0-2.2-.8-2.2-2 0-1.2.9-1.9 2.1-1.9h2.8ZM14.9 14.9c0 2 1.3 3.2 2.7 3.2 1.2 0 2.2-.8 2.2-2 0-1.2-.9-1.9-2.1-1.9h-2.8Z" />
  ),
};

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.65,
  className,
  style,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {glyphs[name]}
    </svg>
  );
}

/** The ProDeveloper monogram: a hand-inked P on a deep forest tile with a copper full stop. */
export function BrandMark({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2.5" y="2.5" width="59" height="59" rx="14" fill="#1d4139" />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="14"
        stroke="#2d574d"
        strokeWidth="1.5"
      />
      <path
        d="M22.1 47.3c-.5-9 .3-20 1-30.4 7.4-.7 15.8.5 18.9 6.5 3.1 7-5.7 12.7-18 11.5"
        stroke="#f7f1e3"
        strokeWidth="4.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25.2 34.6c.1 4.5-.1 9.1 0 12.4"
        stroke="#f7f1e3"
        strokeWidth="4.9"
        strokeLinecap="round"
      />
      <circle cx="45.1" cy="46.2" r="4.2" fill="#d17b49" />
      <path
        d="M43.2 46.4c1.2-.3 2.7-.2 3.8-.1"
        stroke="#f7d7bd"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

const fileColors: Record<FileGlyphKind, string> = {
  cpp: "var(--glyph-cpp)",
  header: "var(--glyph-header)",
  cmake: "var(--glyph-cmake)",
  dev: "var(--glyph-dev)",
  pdpr: "var(--glyph-pdpr)",
  markdown: "var(--glyph-markdown)",
  json: "var(--glyph-json)",
  gitignore: "var(--glyph-muted)",
  text: "var(--glyph-muted)",
};

/** Hand-drawn file glyphs, tinted by file role. */
export function FileGlyph({
  kind,
  size = 18,
}: {
  kind: FileGlyphKind;
  size?: number;
}) {
  const mark = (() => {
    switch (kind) {
      case "cpp":
        return (
          <>
            <path d="M11.4 11.4c-.8-.7-2.2-.5-2.8.5-.6 1.1-.3 2.7.8 3.3.6.4 1.4.3 2-.1" />
            <path d="M13.1 12.4h2.5M14.35 11.2v2.5M13.1 14.6h2.5M14.35 13.4v2.5" />
          </>
        );
      case "header":
        return <path d="M8.5 11.1v4.7M13 11.1v4.7M8.6 13.4H13" />;
      case "cmake":
        return (
          <>
            <circle cx="8.7" cy="15.2" r="1.25" />
            <circle cx="14.2" cy="11.5" r="1.25" />
            <circle cx="14.2" cy="15.4" r="1.25" />
            <path d="M9.9 14.8l3-2.4M10 15.3h2.9" />
          </>
        );
      case "dev":
        return <path d="M10.3 11.7 8.1 13.5l2.1 1.9M12.2 11.7l2.3 1.8-2.1 1.9" />;
      case "pdpr":
        return (
          <path d="M9.3 15.8v-4.6c1.9-.2 3.6.4 3.6 1.8 0 1.4-1.7 1.7-3.5 1.5" />
        );
      case "markdown":
        return (
          <path d="M8.3 11.8v3.7M13.2 11.6v3.7M11.5 13.8l1.7 1.7 1.6-1.8M7.8 16l1.1-.1" />
        );
      case "json":
        return (
          <path d="M10.1 11.3c-1.3-.1-1 1.3-1.4 1.8-.3.4-.7.4-.9.4.2 0 .6.1.9.5.4.5.1 1.9 1.4 1.8M12.8 11.3c1.3-.1 1 1.3 1.4 1.8.3.4.7.4.9.4-.2 0-.6.1-.9.5-.4.5-.1 1.9-1.4 1.8" />
        );
      case "gitignore":
        return <path d="M8.4 11.8l.1 3.6M11.2 11.9l.1 3.4M14 12l.1 3.5" />;
      default:
        return <path d="M8.2 11.9h7.4M8.1 14.1h5.3M8.3 16.2h6.1" />;
    }
  })();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={fileColors[kind]}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: "0 0 auto" }}
    >
      <path
        d="M5.4 3.8c3.1-.2 6.3.1 8.8-.1l4.4 4.5-.1 10.8c0 .6-.4 1-1 1H5.9c-.6 0-1-.4-1-1V5c0-.7.2-1 .5-1.2Z"
        fill="var(--glyph-bg)"
      />
      <path d="M14 3.9v4.6l4.4-.1" />
      <g strokeWidth="1.35">{mark}</g>
    </svg>
  );
}
