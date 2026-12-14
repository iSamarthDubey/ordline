"use client";
import { copy } from "@/config/copy";

import { Fragment, useRef, useState } from "react";
import { Pencil, Trash2, Search, Plus } from "lucide-react";
import { Button } from "../../components/Button";
import { RowActions } from "../table/RowActions";
import { Input } from "../../components/Input";
import styles from "./chat.module.css";

export type ConversationListItem = { id: string; title: string; updatedAt: string };
export function ConversationList({ items, activeId, onSelect, onRename, onDelete, onNew, onClear, appearance = "default", disabled = false }: {
  items: ConversationListItem[]; activeId: string | null; onSelect: (id: string) => void;
  onRename?: (item: ConversationListItem) => void; onDelete?: (item: ConversationListItem) => void; onNew: () => void; onClear?: () => void;
  appearance?: "default" | "sidebar";
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [today] = useState(() => new Date().toDateString());
  const sidebar = appearance === "sidebar";
  const filtered = [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((item) => item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const group = (item: ConversationListItem) => new Date(item.updatedAt).toDateString() === today ? "Today" : "Older";
  return <div className={styles.history}>
    <Button disabled={disabled} onClick={onNew} variant={sidebar ? "ghost" : "secondary"} size={sidebar ? "md" : "sm"} className="justify-start" icon={<Plus size={17} aria-hidden="true" />}>{copy.conversationListNewChat}</Button>
    {sidebar && <Button ref={searchButton} variant="ghost" className="justify-start" icon={<Search size={17} aria-hidden="true" />} aria-expanded={searchOpen} onClick={() => { setSearchOpen(true); requestAnimationFrame(() => searchInput.current?.focus()); }}>{copy.conversationListSearch}</Button>}
    {(!sidebar || searchOpen) && <Input ref={searchInput} data-escape-contained={sidebar || undefined} aria-label={copy.conversationListSearchConversations} placeholder={copy.conversationListSearchConversations} leftIcon={<Search size={14} />} size="sm" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape" && sidebar) { event.preventDefault(); event.stopPropagation(); setSearch(""); setSearchOpen(false); searchButton.current?.focus(); } }} />}
    <div className={sidebar ? "mt-4 flex min-h-0 flex-col gap-1" : styles.historyList} aria-label={copy.conversationListConversations}>
      {!filtered.length && <p className={styles.hint}>{items.length ? copy.conversationListNoMatchingConversations : copy.conversationListNoConversationsYet}</p>}
      {filtered.map((item, index) => <Fragment key={item.id}>
        {sidebar && (!index || group(item) !== group(filtered[index - 1])) && <h3 className="mb-2 mt-5 px-3 text-xs font-medium text-text-3 first:mt-0">{group(item)}</h3>}
        <div className={`${styles.historyRow} group`}>
        <Button disabled={disabled} variant={item.id === activeId ? "secondary" : "ghost"} size={sidebar ? "md" : "sm"} className="min-w-0 flex-1 justify-start font-normal" aria-pressed={item.id === activeId} onClick={() => onSelect(item.id)} title={item.title}>
          <span className="truncate">{item.title}</span>
        </Button>
        {!disabled && (onRename || onDelete) && <div className="shrink-0 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100"><RowActions label={copy.conversationListActionsFor(item.title)} actions={[
          ...(onRename ? [{ key: "rename", label: copy.conversationListRename, icon: <Pencil size={14} />, onSelect: () => onRename(item) }] : []),
          ...(onDelete ? [{ key: "delete", label: copy.conversationListDelete, icon: <Trash2 size={14} />, destructive: true, onSelect: () => onDelete(item) }] : []),
        ]} /></div>}
      </div></Fragment>)}
    </div>
    {!!items.length && onClear && <Button variant="danger-ghost" size="sm" onClick={onClear}>{copy.conversationListClearAllConversations}</Button>}
  </div>;
}
