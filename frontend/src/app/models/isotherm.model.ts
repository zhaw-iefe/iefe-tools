export interface Isotherm {

    h_isotherm: number[];
    p_isotherm: number[];

    //Siede- / Taupunkt
    h_boilingpoint: number;
    p_boilingpoint: number;
    h_dewpoint: number;
    p_dewpoint: number;

    amb_temp: boolean
    temperature: number
}