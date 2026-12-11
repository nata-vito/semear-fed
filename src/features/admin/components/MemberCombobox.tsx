import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, User, X } from "lucide-react";
import { listChurchMembers, type ChurchMemberItem } from "@/features/admin/api";

interface MemberComboboxProps {
  value: string;
  onChange: (userId: string, member?: ChurchMemberItem) => void;
  allowAnonymous?: boolean;
}

export function MemberCombobox({
  value,
  onChange,
  allowAnonymous = true,
}: MemberComboboxProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { data: members, isFetching } = useQuery({
    queryKey: ["admin-church-members", debouncedSearch],
    queryFn: () => listChurchMembers(debouncedSearch, 20),
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (!value) {
      setSelectedLabel("");
    } else if (members) {
      const found = members.find((m) => m.user_id === value);
      if (found) {
        setSelectedLabel(`${found.full_name} (${found.email})`);
      }
    }
  }, [value, members]);

  const handleSelect = (member: ChurchMemberItem | null) => {
    if (!member) {
      onChange("");
      setSelectedLabel("");
    } else {
      onChange(member.user_id, member);
      setSelectedLabel(`${member.full_name} (${member.email})`);
    }
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative space-y-1.5">
      <label className="block text-sm font-medium text-slate-700">
        {allowAnonymous ? "Membro (opcional)" : "Selecionar Membro"}
      </label>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={open ? searchTerm : selectedLabel}
          placeholder={
            allowAnonymous
              ? "Anônimo / Oferta Geral (ou busque por nome)"
              : "Digite o nome ou e-mail do membro..."
          }
          onFocus={() => {
            setOpen(true);
            setSearchTerm("");
          }}
          onChange={(e) => {
            setOpen(true);
            setSearchTerm(e.target.value);
          }}
          className="w-full h-11 rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
        />
        {value && (
          <button
            type="button"
            aria-label="Limpar membro"
            onClick={() => handleSelect(null)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {allowAnonymous && (
            <button
              type="button"
              onClick={() => handleSelect(null)}
              className="w-full px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 border-b border-slate-100 cursor-pointer"
            >
              Anônimo / Oferta Geral de Culto
            </button>
          )}
          {isFetching ? (
            <p className="px-3.5 py-3 text-xs text-slate-500">Buscando membros...</p>
          ) : !members || members.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-slate-500">
              Nenhum membro encontrado.
            </p>
          ) : (
            members.map((m) => (
              <button
                key={m.user_id}
                type="button"
                onClick={() => handleSelect(m)}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50 cursor-pointer"
              >
                <User className="h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{m.full_name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {m.email}
                    {m.congregation ? ` • ${m.congregation}` : ""}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
