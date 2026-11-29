import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Bell, Bus, Calendar, ChartPie, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Coffee, Coins,
  CreditCard, Fuel, Film, Gift, HandCoins, HeartPulse, House, Landmark, List, Mic, PartyPopper, PiggyBank, Plane, Plus, Receipt, Repeat,
  Scissors, Search, Settings, Shirt, ShoppingBag, Smartphone, Sparkles, Tag, TrendingUp, Users, Utensils, Cookie, Wallet, Zap,
  Calculator, Delete, GlassWater, Salad, Car, Hospital, Pill, Stethoscope, Footprints, WashingMachine, CookingPot, Armchair, Wrench, Clapperboard, Ticket, SprayCan, Smile, KeyRound, Sofa,
  Download, Upload, Palette, Shield, Languages, Archive, Info, Clock, TriangleAlert, FileSpreadsheet, Trash2, Pencil, X, Ellipsis, StickyNote,
} from 'lucide-react';
import type { ReactElement } from 'react';

/** One icon family (Lucide), one stroke weight. Sizes and colours come from the styles. */
export const Icon = {
  calc: <Calculator />, backspace: <Delete />, more: <Ellipsis />, outward: <ArrowUpRight />, inward: <ArrowDownLeft />, bell: <Bell />, gear: <Settings />, mic: <Mic />, search: <Search />, home: <House />, entries: <List />, people: <Users />,
  insights: <ChartPie />, plus: <Plus />, back: <ChevronLeft />, next: <ChevronRight />, down: <ChevronDown />, up: <ChevronUp />,
  calendar: <Calendar />, check: <Check />, coins: <Coins />, download: <Download />, upload: <Upload />, palette: <Palette />,
  shield: <Shield />, language: <Languages />, archive: <Archive />, info: <Info />, clock: <Clock />, warning: <TriangleAlert />,
  sheet: <FileSpreadsheet />, note: <StickyNote />, trash: <Trash2 />, edit: <Pencil />, close: <X />, wallet: <Wallet />, bank: <Landmark />, cash: <Banknote />,
  transfer: <ArrowLeftRight />, hand: <HandCoins />, pig: <PiggyBank />, sparkle: <Sparkles />, trend: <TrendingUp />, repeat: <Repeat />,
};

/** Category icons by name. Unknown names get a tag. */
const BY_NAME: Record<string, ReactElement> = {
  food: <Utensils />, snacks: <Cookie />, tea: <Coffee />, 'eating out': <Utensils />, groceries: <ShoppingBag />,
  beverages: <GlassWater />, lunch: <Utensils />, dinner: <Utensils />, 'healthy food': <Salad />,
  transport: <Bus />, petrol: <Fuel />, 'auto and bus': <Bus />, taxi: <Car />, car: <Car />,
  bills: <Receipt />, mobile: <Smartphone />, recharges: <Smartphone />, recharge: <Smartphone />, electricity: <Zap />, subscriptions: <Repeat />,
  rent: <KeyRound />, emi: <CreditCard />, sangam: <HandCoins />, 'mobile emi': <CreditCard />,
  health: <HeartPulse />, hospital: <Hospital />, medicine: <Pill />, doctor: <Stethoscope />,
  apparel: <Shirt />, clothing: <Shirt />, shoes: <Footprints />, laundry: <WashingMachine />,
  household: <Sofa />, kitchen: <CookingPot />, furniture: <Armchair />, repairs: <Wrench />,
  'personal care': <Smile />, products: <SprayCan />, haircut: <Scissors />,
  entertainment: <Film />, movie: <Clapperboard />, activities: <Ticket />,
  festival: <PartyPopper />, gift: <Gift />, trip: <Plane />, shopping: <ShoppingBag />, investment: <TrendingUp />,
  salary: <Banknote />, 'rotation money': <Repeat />, seettu: <PiggyBank />, 'family support': <Users />,
};
export const categoryIcon = (name: string): ReactElement => BY_NAME[name.trim().toLowerCase()] ?? <Tag />;
