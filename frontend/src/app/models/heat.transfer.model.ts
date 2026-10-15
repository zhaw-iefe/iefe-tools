export interface HeatTransferModel {
    ambAirUsed: boolean;
    ambAirUsage: string;
    ambTemp: number;
    evapTemp: number;
    condTemp: number;
    superheat: number;
    subcool: number;
}