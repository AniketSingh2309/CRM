"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import {
  Search, SlidersHorizontal, X, LayoutGrid, List, CalendarDays,
  BarChart3, Activity as ActivityIcon, ChevronLeft, ChevronRight, Star, Plus, Check, Upload,
} from "lucide-react";
import {
  FILTER_LABELS, GROUPBY_LABELS, type Facet, type FilterKey, type GroupByKey, type SearchState,
} from "@/lib/leads/search";
import { cn } from "@/lib/utils";
import { saveFilter } from "@/app/actions/settings";
import { useToast } from "@/components/ui/toast";

const FACET_FIELDS: { field: Facet["field"]; label: string }[] = [
  { field: "institution", label: "Institution" },
  { field: "contact", label: "Contact" },
  { field: "phone", label: "Phone" },
  { field: "city", label: "City" },
  { field: "email", label: "Email" },
];

type ViewKey = "kanban" | "list" | "calendar" | "pivot" | "activity";
const VIEW_ROUTES: Record<ViewKey, string> = {
  kanban: "/crm/pipeline",
  list: "/crm/leads",
  calendar: "/crm/calendar",
  pivot: "/crm/reporting",
  activity: "/crm/activities",
};

export function CrmControlPanel({
  breadcrumb,
  state,
  currentView,
  total,
  savedFilters = [],
  onNew,
  onImport,
}: {
  breadcrumb: string;
  state: SearchState;
  currentView: ViewKey;
  total: number;
  savedFilters?: { id: string; name: string; domain: unknown }[];
  onNew: () => void;
  onImport?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { toast } = useToast();

  const [text, setText] = useState("");
  const [showSuggest, setShowSuggest] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setShowPanel(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function pushState(next: SearchState, view: ViewKey = currentView) {
    const params = new URLSearchParams(sp.toString());
    if (next.facets.length) params.set("facets", JSON.stringify(next.facets));
    else params.delete("facets");
    if (next.filters.length) params.set("filters", next.filters.join(","));
    else params.delete("filters");
    if (next.groupBy) params.set("groupBy", next.groupBy);
    else params.delete("groupBy");
    router.push(`${VIEW_ROUTES[view]}?${params.toString()}`);
  }

  function addFacet(field: Facet["field"], value: string) {
    if (!value.trim()) return;
    pushState({ ...state, facets: [...state.facets, { field, value: value.trim() }] });
    setText("");
    setShowSuggest(false);
  }
  function removeFacet(i: number) {
    pushState({ ...state, facets: state.facets.filter((_, idx) => idx !== i) });
  }
  function toggleFilter(key: FilterKey) {
    const has = state.filters.includes(key);
    pushState({ ...state, filters: has ? state.filters.filter((f) => f !== key) : [...state.filters, key] });
  }
  function setGroupBy(key?: GroupByKey) {
    pushState({ ...state, groupBy: state.groupBy === key ? undefined : key });
  }

  return (
    <div className="flex flex-col border-b border-gray-200 bg-white">
      <div className="flex items-center gap-2 px-3 py-2">
        {/* Left: breadcrumb + New */}
        <button className="o-btn o-btn-primary" onClick={onNew} title="New (Alt+C)">
          New
        </button>
        {onImport && (
          <button className="o-btn o-btn-secondary" onClick={onImport} title="Import leads from CSV">
            <Upload size={14} /> Import
          </button>
        )}
        <div className="ml-1 flex items-center gap-1 text-md font-medium text-gray-700">
          <span className="text-gray-500">{breadcrumb}</span>
        </div>

        {/* Center: search */}
        <div className="relative mx-auto flex max-w-2xl flex-1 items-center">
          <div className="flex w-full flex-wrap items-center gap-1 rounded-o border border-gray-300 bg-white px-2 py-1 focus-within:border-brand-secondary">
            <Search size={15} className="text-gray-400" />
            {state.facets.map((f, i) => (
              <span key={i} className="o-chip">
                <span className="text-gray-500">{FACET_FIELDS.find((x) => x.field === f.field)?.label}:</span>
                {f.value}
                <button onClick={() => removeFacet(i)} className="text-gray-400 hover:text-gray-700">
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setShowSuggest(!!e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") addFacet("institution", text);
                if (e.key === "Escape") setShowSuggest(false);
              }}
              placeholder={state.facets.length ? "" : "Search…"}
              className="min-w-[120px] flex-1 border-0 bg-transparent px-1 py-0.5 text-base outline-none"
              data-search-input
            />
            <button
              onClick={() => setShowPanel((s) => !s)}
              className="ml-auto rounded p-1 text-gray-500 hover:bg-gray-100"
              title="Filters"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>

          {/* Suggestions */}
          {showSuggest && text && (
            <div className="absolute left-0 top-full z-40 mt-1 w-full overflow-hidden rounded-o border border-gray-200 bg-white shadow-dropdown">
              {FACET_FIELDS.map((f) => (
                <button
                  key={f.field}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-base hover:bg-gray-100"
                  onClick={() => addFacet(f.field, text)}
                >
                  Search <b>{f.label}</b> for: <span className="text-brand-secondary">{text}</span>
                </button>
              ))}
            </div>
          )}

          {/* Filters / GroupBy / Favorites panel */}
          {showPanel && (
            <div
              ref={panelRef}
              className="absolute right-0 top-full z-40 mt-1 flex w-[640px] gap-0 overflow-hidden rounded-o border border-gray-200 bg-white shadow-dropdown"
            >
              <Panel title="Filters">
                {(Object.keys(FILTER_LABELS) as FilterKey[]).map((k) => (
                  <PanelItem key={k} active={state.filters.includes(k)} onClick={() => toggleFilter(k)}>
                    {FILTER_LABELS[k]}
                  </PanelItem>
                ))}
              </Panel>
              <Panel title="Group By">
                {(Object.keys(GROUPBY_LABELS) as GroupByKey[]).map((k) => (
                  <PanelItem key={k} active={state.groupBy === k} onClick={() => setGroupBy(k)}>
                    {GROUPBY_LABELS[k]}
                  </PanelItem>
                ))}
              </Panel>
              <Panel title="Favorites" last>
                {savedFilters.length === 0 && (
                  <div className="px-3 py-2 text-sm text-gray-400">No saved favorites</div>
                )}
                {savedFilters.map((sf) => (
                  <PanelItem key={sf.id} active={false} onClick={() => applyDomain(router, pathname, sf.domain)}>
                    <Star size={12} className="text-o-star" /> {sf.name}
                  </PanelItem>
                ))}
                <button
                  className="mt-1 flex w-full items-center gap-1 px-3 py-1.5 text-left text-sm text-brand-secondary hover:bg-gray-100"
                  onClick={async () => {
                    const name = prompt("Name this favorite search:");
                    if (!name) return;
                    const res = await saveFilter(name, state);
                    if (res.ok) toast({ title: "Favorite saved" });
                  }}
                >
                  <Plus size={13} /> Save current search
                </button>
              </Panel>
            </div>
          )}
        </div>

        {/* Right: pager + view switcher */}
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden items-center gap-1 text-sm text-gray-500 sm:flex">
            <span>
              1-{Math.min(total, 80)} / {total}
            </span>
            <button className="rounded p-1 hover:bg-gray-100" disabled>
              <ChevronLeft size={15} />
            </button>
            <button className="rounded p-1 hover:bg-gray-100" disabled>
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="flex items-center rounded-o border border-gray-300">
            <ViewBtn icon={<LayoutGrid size={15} />} active={currentView === "kanban"} onClick={() => pushState(state, "kanban")} />
            <ViewBtn icon={<List size={15} />} active={currentView === "list"} onClick={() => pushState(state, "list")} />
            <ViewBtn icon={<CalendarDays size={15} />} active={currentView === "calendar"} onClick={() => pushState(state, "calendar")} />
            <ViewBtn icon={<BarChart3 size={15} />} active={currentView === "pivot"} onClick={() => pushState(state, "pivot")} />
            <ViewBtn icon={<ActivityIcon size={15} />} active={currentView === "activity"} onClick={() => pushState(state, "activity")} last />
          </div>
        </div>
      </div>
    </div>
  );
}

function applyDomain(router: ReturnType<typeof useRouter>, pathname: string, domain: unknown) {
  const d = domain as SearchState;
  const params = new URLSearchParams();
  if (d.facets?.length) params.set("facets", JSON.stringify(d.facets));
  if (d.filters?.length) params.set("filters", d.filters.join(","));
  if (d.groupBy) params.set("groupBy", d.groupBy);
  router.push(`${pathname}?${params.toString()}`);
}

function Panel({ title, children, last }: { title: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={cn("min-w-0 flex-1 py-1", !last && "border-r border-gray-200")}>
      <div className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{title}</div>
      {children}
    </div>
  );
}

function PanelItem({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-base hover:bg-gray-100",
        active ? "font-medium text-brand" : "text-gray-700"
      )}
    >
      <span className="flex items-center gap-1.5">{children}</span>
      {active && <Check size={14} className="text-brand-secondary" />}
    </button>
  );
}

function ViewBtn({ icon, active, onClick, last }: { icon: React.ReactNode; active: boolean; onClick: () => void; last?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-1.5 text-gray-500 hover:bg-gray-100",
        !last && "border-r border-gray-300",
        active && "bg-gray-100 text-brand"
      )}
    >
      {icon}
    </button>
  );
}
