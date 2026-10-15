import { Isentropic } from "./isentropic.model";
import { Isotherm } from "./isotherm.model";
import { Isovapor } from "./isovapor.model";

export interface Refrigerant {
  id: number;
  natural: boolean;
  GWP: string;
  PFOA: string;
  name: string;
  suffix: string;

  T_crit: number;
  p_crit: number;
  h_crit: number;

  p_diagram_start: number;
  p_diagram_end: number;
  
  
  h_boilingpoint: number;
  p_boilingpoint: number;
  h_dewpoint: number;
  p_dewpoint: number;
  

  isotherms: Isotherm[];
  isovapors: Isovapor[];
  isentropics: Isentropic[];

  p_boilingline: number[];
  h_boilingline: number[];
  p_dewline: number[];
  h_dewline: number[];
}