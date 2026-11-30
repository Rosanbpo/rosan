import { Briefcase, Headphones, LayoutGrid, Megaphone, Settings, Users, Wallet } from "lucide-react";

export function areaIcon(name: string) {
  const n = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/comerc|venda/.test(n)) return Briefcase;
  if (/market|conteud/.test(n)) return Megaphone;
  if (/financ|fiscal|contab|cobranc/.test(n)) return Wallet;
  if (/atend|suporte|sucesso|relacion/.test(n)) return Headphones;
  if (/pessoa|equipe|rh|gente/.test(n)) return Users;
  if (/gest|oper|process|admin/.test(n)) return Settings;
  return LayoutGrid;
}

