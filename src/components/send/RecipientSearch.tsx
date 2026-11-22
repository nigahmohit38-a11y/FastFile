"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PublicUser } from "@/lib/users";
import { cn } from "@/lib/cn";
import { fieldClasses } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";

const DEBOUNCE_MS = 250;

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; results: PublicUser[] }
  | { status: "error"; message: string };

export function RecipientSearch({
  value,
  onChange,
  disabled = false,
}: {
  value: PublicUser | null;
  onChange: (user: PublicUser | null) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const listboxId = `${id}-listbox`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearch({ status: "loading" });
      try {
        const response = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as { users?: PublicUser[]; error?: string };
        if (!response.ok) {
          setSearch({ status: "error", message: data.error ?? "Search failed." });
          return;
        }
        setSearch({ status: "done", results: data.users ?? [] });
        setActiveIndex(0);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSearch({
          status: "error",
          message: error instanceof Error ? error.message : "Search failed.",
        });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const results = trimmed && search.status === "done" ? search.results : [];
  const showList = open && trimmed.length > 0;

  function select(user: PublicUser) {
    onChange(user);
    setQuery("");
    setSearch({ status: "idle" });
    setOpen(false);
  }

  function clearSelection() {
    onChange(null);
    // Wait for the input to mount again before focusing it.
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      if (showList && results[activeIndex]) {
        event.preventDefault();
        select(results[activeIndex]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  if (value) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Recipient</span>
        <div className="flex items-center gap-3 rounded-xl border border-primary/50 bg-primary/5 p-2.5 pl-3 shadow-glow">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-accent/50 bg-accent/10 font-display text-sm font-semibold text-accent"
          >
            {value.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium">{value.name}</p>
            <p className="truncate text-xs text-muted">{value.email}</p>
          </div>
          <button
            type="button"
            onClick={clearSelection}
            disabled={disabled}
            aria-label={`Remove ${value.name} as recipient`}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-surface-raised hover:text-ink disabled:opacity-40"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  const activeId = showList && results[activeIndex] ? `${id}-option-${activeIndex}` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-input`} className="text-sm font-medium">
        Recipient
      </label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="Search by name or email"
          value={query}
          disabled={disabled}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          className={cn(fieldClasses, "pr-10 pl-10")}
        />
        {search.status === "loading" && trimmed && (
          <Spinner className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-primary" />
        )}

        {showList && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-line bg-surface-raised shadow-card">
            {search.status === "error" && (
              <p className="px-4 py-3 text-sm text-danger">{search.message}</p>
            )}
            {search.status === "done" && results.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted">No users match “{trimmed}”.</p>
            )}
            <ul id={listboxId} role="listbox" aria-label="Matching users" className="max-h-72 overflow-y-auto py-1">
              {results.map((user, index) => (
                <li
                  key={user.id}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  // Keep focus in the input so the blur doesn't close the list before the click.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(user)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-4 py-2.5",
                    index === activeIndex && "bg-primary/10",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent"
                  >
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-sm font-medium">{user.name}</span>
                    <span className="block truncate text-xs text-muted">{user.email}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="text-xs text-muted">Only people with a FastFile account can receive files.</p>
    </div>
  );
}
