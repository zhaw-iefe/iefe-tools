from __future__ import annotations

import logging
import math
from copy import deepcopy
from types import MappingProxyType

import CoolProp.CoolProp as CP
import numpy as np
from schemas.isentropic import IsentropicRead
from schemas.isotherm import IsothermRead
from schemas.isovapor import IsovaporRead
from schemas.refrigerant import RefrigerantRead
from schemas.refrigerationcircuit import RefrigeratorCircuitRead

logger = logging.getLogger(__name__)

def _get_coolprop_name(ref_name: str) -> str:
    """Return the refrigerant name expected by CoolProp."""
    return "R1234ze(E)" if ref_name == "R1234ze" else ref_name


def _get_frontend_name(ref_name: str) -> str:
       """Return the refrigerant name expected by CoolProp."""
       return "R1234ze" if ref_name == "R1234ze(E)" else ref_name

# ============================================================================ 
# Configuration / constants
# ============================================================================ 

FLUIDS: tuple[str, ...]= ("R290", "R744", "R717", "R1234ze(E)", "R600a", "R134a", "R22", "R410a", "R404a")

# CoolProp configuration centralized
for fluid in FLUIDS:
       try:
              CP.set_reference_state(fluid, "IIR")
              logger.debug("CoolProp reference state configured: fluid=%s, state=IIR", fluid)
       except (ValueError, RuntimeError) as exc:
              logger.exception("Failed to configure CoolProp reference state: fluid=%s", fluid)
              
              raise RuntimeError(f"Failed to initialize CoolProp for refrigerant '{fluid}'") from exc
       
# Hard limits for numerical calculations.
MAX_PRESSURE_POINTS = 130 
MAX_ISENTROPES = 100

MIN_EVAP_TEMP_safety = -50
MAX_EVAP_TEMP = 60.0

MIN_COND_TEMP = -30.0
MAX_COND_TEMP_safety = 150

MIN_AMB_TEMP = -30.0
MAX_AMB_TEMP = 60.0


MIN_SUPERHEAT = 0.0
MAX_SUPERHEAT = 15.0

MIN_SUBCOOL = 0.0
MAX_SUBCOOL = 15.0

MIN_EFFICIENCY = 0.1
MAX_EFFICIENCY = 1.0


# ============================================================================ 
# Static refrigerant metadata
# ============================================================================ 

_REFRIGERANTS: tuple[RefrigerantRead, ...] = (
       RefrigerantRead(id = 1, name = "R290", suffix = " - Propane", p_diagram_start = 0.5, p_diagram_end = 50, T_min = (-60 + 273.15), min_evap_temp = -30, max_cond_temp = 95, natural=True, GWP="3", PFOA="0"),
       RefrigerantRead(id = 5, name = "R600a", suffix = " - Isobutane", p_diagram_start = 0.25, p_diagram_end = 50, T_min = (-45 + 273.15), min_evap_temp = -40, max_cond_temp = 63, natural=True, GWP="3", PFOA="0"),
       RefrigerantRead(id = 3, name = "R717", suffix = " - Ammonia", p_diagram_start = 0.5, p_diagram_end = 200, T_min = (-45 + 273.15), min_evap_temp = -40, max_cond_temp = 130, natural=True, GWP="0", PFOA="0"),
       RefrigerantRead(id = 2, name = "R744", suffix = " - CO2", p_diagram_start = 20, p_diagram_end = 120, T_min = (-20 + 273.15), min_evap_temp = -18, max_cond_temp = 30, natural=True, GWP="1", PFOA="0"),
       RefrigerantRead(id = 7, name = "R22", p_diagram_start = 0.5, p_diagram_end = 80, T_min = (-55 + 273.15), min_evap_temp = -40, max_cond_temp = 63, natural=False, GWP="1810", PFOA="<25 ppb"),
       RefrigerantRead(id = 10, name = "R32", p_diagram_start = 0.9, p_diagram_end = 80, T_min = (-55 + 273.15), min_evap_temp = -40, max_cond_temp = 63, natural=False, GWP="675", PFOA="0"),
       RefrigerantRead(id = 6, name = "R134a", p_diagram_start = 0.5, p_diagram_end = 50, T_min = (-41 + 273.15), min_evap_temp = -30, max_cond_temp = 63, natural=False, GWP="1430", PFOA="<25 ppb"),
       RefrigerantRead(id = 9, name = "R404a", p_diagram_start = 0.7, p_diagram_end = 40, T_min = (-53 + 273.15), min_evap_temp = -40, max_cond_temp = 63, natural=False, GWP="3922", PFOA="<25 ppb"),
       RefrigerantRead(id = 8, name = "R410a", p_diagram_start = 0.8, p_diagram_end = 40.5, T_min = (-55 + 273.15), min_evap_temp = -40, max_cond_temp = 63, natural=False, GWP="2088", PFOA="<25 ppb"),
       RefrigerantRead(id = 4, name = "R1234ze", p_diagram_start = 1.1, p_diagram_end = 40, T_min = (-15 + 273.15), min_evap_temp = -12, max_cond_temp = 63, natural=False, GWP="<1", PFOA="<25 ppb"),
)


REFRIGERANTS_BY_ID = MappingProxyType({
    ref.id: ref
    for ref in _REFRIGERANTS
})

ALLOWED_REFRIGERANTS = frozenset(
    ref.name for ref in _REFRIGERANTS
)

ALLOWED_REFRIGERANT_IDS = frozenset(
       ref.id for ref in _REFRIGERANTS
)

# ============================================================================ 
# # Validation helpers
# ============================================================================ 


def get_refrigerant_by_id(refrigerant_id: int) -> RefrigerantRead | None:
       logger.info("Generating refrigerant diagram: refrigerant_id=%s", refrigerant_id)
       
       ref = REFRIGERANTS_BY_ID.get(refrigerant_id)
       
       if ref is None:
              logger.warning("Unknown refrigerant id requested: refrigerant_id=%s", refrigerant_id)
              return None
                     
                     
       # add logic to add all lines and critical point to refrigerant
       refrigerant: RefrigerantRead = deepcopy(ref)
       refrigerant.name = _get_coolprop_name(refrigerant.name)
       
       logger.debug(
              "Starting refrigerant calculation: id=%s, name=%s", 
              refrigerant.id, 
              refrigerant.name
       )

       try:
              pressures_bar = get_pressures_bar(refrigerant)
              
              reset_refrigerant(refrigerant)
              get_crit_point(refrigerant)
              get_isotherms_under_critPoint(refrigerant, pressures_bar)
              get_isotherms_over_critPoint(refrigerant, pressures_bar)
              get_dome_line(refrigerant)
              get_isovapor_lines(refrigerant)
              get_isentropic_lines(refrigerant, pressures_bar)
              
       except ValueError:
              logger.exception(
                     "Invalid CoolProp calculation: refrigerant_id=%s, name=%s",
                     refrigerant.id,
                     refrigerant.name
              )
              return None
                           
       except (RuntimeError, TypeError, IndexError):
              logger.exception(
                     "Refrigerant calculation failed: refrigerant_id=%s, name=%s",
                     refrigerant.id,
                     refrigerant.name
              )
              return None
       
       except Exception:
              logger.exception(
                     "Unexpected error while generating refrigerant: refrigerant_id=%s, name=%s",
                     refrigerant.id,
                     refrigerant.name
              )
              return None
       
       
       
       logger.info(
              "Refrigerant diagram generated successfully: refrigerant_id=%s, name=%s",
              refrigerant.id,
              refrigerant.name
       )
       
       refrigerant.name = _get_frontend_name(refrigerant.name)
       
       return refrigerant


def list_refrigerants() -> list[RefrigerantRead]:
     return list(deepcopy(_REFRIGERANTS))


def reset_refrigerant(refrigerant: RefrigerantRead) -> None:
       
       logger.debug(
              "Resetting calculated refrigerant data: id=%s, name=%s",
              refrigerant.id,
              refrigerant.name
       )
       
       refrigerant.isotherms.clear()
       refrigerant.isovapors.clear()
       refrigerant.isentropics.clear()
       refrigerant.p_boilingline.clear()
       refrigerant.h_boilingline.clear()
       refrigerant.p_dewline.clear()
       refrigerant.h_dewline.clear()


def get_crit_point(refrigerant: RefrigerantRead) -> None:
       
       logger.debug(
              "Calculating critical point: refrigerant=%s",
              refrigerant.name
       )
       
       try:
              refrigerant.T_crit = float(CP.PropsSI("Tcrit", refrigerant.name)) # [K]
              refrigerant.p_crit = float(CP.PropsSI("pcrit", refrigerant.name)) # [Pa]
              refrigerant.h_crit = float(CP.PropsSI("H", "T", refrigerant.T_crit, "P", refrigerant.p_crit, refrigerant.name)) / 1000
              
       except ValueError as exc:
              logger.exception(
                     "CoolProp failed to calculate critical point: refrigerant=%s",
                     refrigerant.name,
              )
       
              raise ValueError(
                     f"Could not calculate critical point for refrigerant '{refrigerant.name}'"
              ) from exc

       logger.debug(
              "Critical point calculated: refrigerant=%s, "
              "Tcrit=%.3f K, pcrit=%.3f Pa, hcrit=%.3f kJ/kg",
              refrigerant.name,
              refrigerant.T_crit,
              refrigerant.p_crit,
              refrigerant.h_crit,
       )


def get_pressures_bar(refrigerant: RefrigerantRead) -> list[float]:
       
       logger.debug(
              "Generating pressure grid: refrigerant=%s, start=%.3f bar, end=%.3f bar",
              refrigerant.name,
              refrigerant.p_diagram_start,
              refrigerant.p_diagram_end,
       )

       start = max(refrigerant.p_diagram_start - 0.1, 0.01)
       if refrigerant.name == 'R410a':
              pressures_bar = np.logspace(np.log10(start), np.log10(refrigerant.p_diagram_end+30), num=MAX_PRESSURE_POINTS) # Isentropen und Isenthalpen genug hoch zeichnen im Diagram
       else:
              pressures_bar = np.logspace(np.log10(start), np.log10(refrigerant.p_diagram_end+0.1), num=MAX_PRESSURE_POINTS) 
       return pressures_bar.tolist()
       


def get_isotherms_under_critPoint(refrigerant: RefrigerantRead, pressures_bar: list) -> None:
       
       if refrigerant.T_crit == None:
              logger.error(
                     "Critical temperature of refrigerant is None. "
                     "Cannot calculate subcritical isotherms. refrigerant=%s",
                     refrigerant.name,
              )           
              return
       
       try:

              temps: list[int] = [num for num in range(np.int64(refrigerant.T_min), np.int64(refrigerant.T_crit)) if num % 10 == 3]
       
       except (TypeError, ValueError, OverflowError):
              logger.exception(
                     "Failed to generate isotherm temperatures: "
                     "refrigerant=%s, T_min=%s, T_crit=%s",
                     refrigerant.name,
                     refrigerant.T_min,
                     refrigerant.T_crit,
              )
              return

       for temp in temps:
              temp_K = temp + 0.15
              
              h_l = []
              h_g = []
              p_l = []
              p_g = []
              
              try:
                     # ------------------------------------------------------
                     # Boiling point
                     # ------------------------------------------------------                     
                     try:
                            p_boilingp = np.float64(CP.PropsSI('P', 'T', temp_K, 'Q', 0, refrigerant.name) / 1e5)
                            h_boilingp = np.float64(CP.PropsSI('H', 'T', temp_K, 'Q', 0, refrigerant.name) / 1000)
                     except ValueError:
                            p_boilingp = None
                            h_boilingp = None
                            
                            logger.debug(
                                   "Boiling point unavailable: "
                                   "refrigerant=%s, temperature=%s",
                                   refrigerant.name,
                                   temp,
                            )
              
                     # ------------------------------------------------------
                     # Dew point
                     # ------------------------------------------------------        
                     try:
                            p_dewp = np.float64(CP.PropsSI('P', 'T', temp_K, 'Q', 1, refrigerant.name) / 1e5)
                            h_dewp = np.float64(CP.PropsSI('H', 'T', temp_K, 'Q', 1, refrigerant.name) / 1000)
                     except ValueError:
                            p_dewp = None
                            h_dewp = None
                            
                            logger.debug(
                                   "Dew point unavailable: "
                                   "refrigerant=%s, temperature=%s",
                                   refrigerant.name,
                                   temp,
                            )


                     # ------------------------------------------------------
                     # Phase points
                     # ------------------------------------------------------
                     for p_bar in pressures_bar:

                            try:
                                   pressure_pa = p_bar * 1e5

                                   h = float(CP.PropsSI("H", "T", temp_K, "P", pressure_pa, refrigerant.name) / 1000)

                                   phase = CP.PhaseSI("T", temp_K, "P", pressure_pa, refrigerant.name)

                            except ValueError:
                                   logger.debug(
                                          "Could not calculate phase point: "
                                          "refrigerant=%s, temperature=%s, "
                                          "pressure_bar=%s",
                                          refrigerant.name,
                                          temp,
                                          p_bar,
                                   )
                                   continue

                            if "liquid" in phase:
                                   h_l.append(h)
                                   p_l.append(p_bar)

                            elif phase in (
                                   "gas",
                                   "supercritical",
                                   "supercritical liquid",
                            ):
                                   h_g.append(h)
                                   p_g.append(p_bar)
                     
                     
                     
                     # ------------------------------------------------------
                     # Connect liquid branch to boiling point
                     # ------------------------------------------------------
                     if h_boilingp is not None and p_boilingp is not None:
                            # die Verbindungspunkte zur isothermen im zweiphasengebiet anhängen, damit kein Unterbruch im Plot vorliegt              
                            h_l.insert(0, h_boilingp)
                            p_l.insert(0, p_boilingp)
                            
                            h_l.reverse()
                            p_l.reverse()
                     
                     # ------------------------------------------------------
                     # Connect gas branch to dew point
                     # ------------------------------------------------------
                     if h_dewp is not None and p_dewp is not None:
                            # Gasphase, ergänze den Übergangspunkt zum Zweiphasengebiet am Ende der Liste
                            h_g.append(h_dewp)
                            p_g.append(p_dewp) 
                            
                            h_g.reverse() 
                            p_g.reverse()

                     
                     # ------------------------------------------------------
                     # Combine both branches
                     # ------------------------------------------------------
                     h_isotherm = h_l + h_g
                     p_isotherm = p_l + p_g
                     
                     if not h_isotherm or not p_isotherm:
                            logger.warning(
                                   "No valid points calculated for "
                                   "isotherm: refrigerant=%s, "
                                   "temperature=%s",
                                   refrigerant.name,
                                   temp,
                            )
                            continue
                     
                     # ------------------------------------------------------
                     # Store isotherm
                     # ------------------------------------------------------
                     refrigerant.isotherms.append(
                            IsothermRead(
                                   temperature=temp, 
                                   h_isotherm = h_isotherm,
                                   p_isotherm = p_isotherm,
                                   h_boilingpoint=h_boilingp, 
                                   p_boilingpoint=p_boilingp,
                                   h_dewpoint=h_dewp,
                                   p_dewpoint=p_dewp
                            )
                     )
                     
                     
              except Exception:
                     logger.exception(
                            "Failed to calculate isotherm: "
                            "refrigerant=%s, temperature=%s",
                            refrigerant.name,
                            temp,
                     )
                     continue  
                     
                     
                     

def get_isotherms_over_critPoint(refrigerant: RefrigerantRead, pressures_bar: list) -> None:
       
       if refrigerant.T_crit == None:
              logger.error('Critical temperature of refrigerant is None. Cannot calculate transcritical isotherms: refrigerant=%s', refrigerant.name)              
              return
       
       try:
              temp_start = refrigerant.T_crit
              
              if refrigerant.name == "R717":
                     temp_end = refrigerant.T_crit + 100
                     temp_end_20_steps = temp_end + 330
                     temps = [num for num in range(np.int64(temp_start), np.int64(temp_end)) if num % 10 == 3]
                     temps.extend([num for num in range(np.int64(temp_end), np.int64(temp_end_20_steps)) if num % 20 == 3])
              else:       
                     temp_end = refrigerant.T_crit + 100
                     temps = [num for num in range(np.int64(temp_start), np.int64(temp_end)) if num % 10 == 3]
                     
       except (TypeError, ValueError, OverflowError):
              logger.exception(
                     "Failed to generate isotherm temperatures: "
                     "refrigerant=%s, T_start=%s, T_end=%s",
                     refrigerant.name,
                     temp_start,
                     temp_end,
              )
              return
       
       for temp in temps:
              temp_K = temp + 0.15
              
              h_list = []
              p_list = []
              
              try:
                     for p_bar in pressures_bar:
                            pressure_pa = p_bar * 1e5
                    
                            try:
                                   h = CP.PropsSI('H', 'T', temp_K, 'P', pressure_pa, refrigerant.name) / 1000
                                   
                                   h_list.append(h)
                                   p_list.append(p_bar)
                                   
                            except (ValueError, RuntimeError):
                                   logger.debug(
                                          "CoolProp could not calculate transcritical "
                                          "isotherm point: refrigerant=%s, T=%s K, p=%s bar",
                                          refrigerant.name,
                                          temp_K,
                                          p_bar
                                   )
                                   continue
              
                     if not h_list:
                            logger.warning(
                                   "No valid points calculated for transcritical "
                                   "isotherm: refrigerant=%s, temperature=%s °C",
                                   refrigerant.name,
                                   temp,
                            )
                            continue

                     refrigerant.isotherms.append(
                            IsothermRead(
                                   temperature=temp,
                                   h_isotherm=h_list,
                                   p_isotherm=p_list
                            )
                     )

              except (ValueError, RuntimeError):
                     logger.exception(
                            "CoolProp failed while calculating transcritical "
                            "isotherm: refrigerant=%s, temperature=%s °C",
                            refrigerant.name,
                            temp
                     )

              except Exception:
                     logger.exception(
                            "Unexpected error while calculating transcritical "
                            "isotherm: refrigerant=%s, temperature=%s °C",
                            refrigerant.name,
                            temp
                     )
                            
                            
def get_amb_iso(ref_name: str, amb_iso_temp: float) -> IsothermRead | None:
    """
    Calculate an ambient-temperature isotherm for the log(p)-h diagram.

    For CO2 (R744) above the critical temperature, no saturation
    points exist. Therefore, the complete valid pressure range is
    treated as one continuous supercritical isotherm.
    """

    # ====================================================================
    # Validate input
    # ====================================================================

    if ref_name not in ALLOWED_REFRIGERANTS:
        logger.warning(
            "Unsupported refrigerant requested for ambient isotherm: "
            "refrigerant=%s",
            ref_name,
        )
        return None

    if not math.isfinite(amb_iso_temp):
        logger.warning(
            "Invalid ambient isotherm temperature: "
            "refrigerant=%s, temperature=%s",
            ref_name,
            amb_iso_temp,
        )
        return None

    if not MIN_AMB_TEMP <= amb_iso_temp <= MAX_AMB_TEMP:
        logger.warning(
            "Ambient isotherm temperature out of range: "
            "refrigerant=%s, temperature=%s, allowed_range=[%s, %s]",
            ref_name,
            amb_iso_temp,
            MIN_AMB_TEMP,
            MAX_AMB_TEMP,
        )
        return None

    # ====================================================================
    # Resolve refrigerant
    # ====================================================================

    ref = next(
        (ref for ref in _REFRIGERANTS if ref.name == ref_name),
        None,
    )

    if ref is None:
        logger.error(
            "Refrigerant metadata not found: refrigerant=%s",
            ref_name,
        )
        return None

    # Use CoolProp's canonical name consistently
    refrigerant = deepcopy(ref)
    refrigerant.name = _get_coolprop_name(ref_name)

    logger.debug(
        "Resolved refrigerant name: input=%s, CoolProp=%s",
        ref_name,
        refrigerant.name,
    )

    temp_K = amb_iso_temp + 273.15

    # ====================================================================
    # Pressure grid
    # ====================================================================

    pressures_bar = get_pressures_bar(ref)

    h_l: list[float] = []
    h_g: list[float] = []
    p_l: list[float] = []
    p_g: list[float] = []

    logger.debug(
        "Calculating ambient isotherm: "
        "refrigerant=%s, temperature=%s °C, pressure_points=%d",
        ref_name,
        amb_iso_temp,
        len(pressures_bar),
    )

    try:
        # ====================================================================
        # Critical point handling
        # ====================================================================

        critical_temp_K = CP.PropsSI(
            "Tcrit",
            refrigerant.name,
        )

        is_supercritical_temperature = temp_K >= critical_temp_K

        logger.debug(
            "Isotherm critical-temperature check: "
            "refrigerant=%s, temperature=%s °C, Tcrit=%.3f °C, "
            "supercritical=%s",
            ref_name,
            amb_iso_temp,
            critical_temp_K - 273.15,
            is_supercritical_temperature,
        )

        # ====================================================================
        # Saturation points
        #
        # These do NOT exist above the critical temperature.
        # ====================================================================

        p_boilingp = None
        h_boilingp = None
        p_dewp = None
        h_dewp = None

        if not is_supercritical_temperature:

            # ------------------------------------------------------------
            # Boiling point
            # ------------------------------------------------------------

            try:
                p_boilingp = float(
                    CP.PropsSI(
                        "P",
                        "T", temp_K,
                        "Q", 0,
                        refrigerant.name,
                    ) / 1e5
                )

                h_boilingp = float(
                    CP.PropsSI(
                        "H",
                        "T", temp_K,
                        "Q", 0,
                        refrigerant.name,
                    ) / 1000
                )

            except (ValueError, RuntimeError):
                logger.debug(
                    "No boiling point available for ambient isotherm: "
                    "refrigerant=%s, temperature=%s °C",
                    ref_name,
                    amb_iso_temp,
                )

            # ------------------------------------------------------------
            # Dew point
            # ------------------------------------------------------------

            try:
                p_dewp = float(
                    CP.PropsSI(
                        "P",
                        "T", temp_K,
                        "Q", 1,
                        refrigerant.name,
                    ) / 1e5
                )

                h_dewp = float(
                    CP.PropsSI(
                        "H",
                        "T", temp_K,
                        "Q", 1,
                        refrigerant.name,
                    ) / 1000
                )

            except (ValueError, RuntimeError):
                logger.debug(
                    "No dew point available for ambient isotherm: "
                    "refrigerant=%s, temperature=%s °C",
                    ref_name,
                    amb_iso_temp,
                )

        # ====================================================================
        # Calculate isotherm points
        # ====================================================================

        for p_bar in pressures_bar:

            pressure_pa = p_bar * 1e5

            try:
                h = CP.PropsSI(
                    "H",
                    "T", temp_K,
                    "P", pressure_pa,
                    refrigerant.name,
                ) / 1000.0

            except (ValueError, RuntimeError):
                logger.debug(
                    "CoolProp could not calculate isotherm point: "
                    "refrigerant=%s, temperature=%s °C, pressure=%s bar",
                    ref_name,
                    amb_iso_temp,
                    p_bar,
                )
                continue

            # ============================================================
            # Supercritical isotherm
            #
            # Above Tcrit there is no liquid/gas separation.
            # All valid points belong to one continuous curve.
            # ============================================================

            if is_supercritical_temperature:
                h_g.append(h)
                p_g.append(p_bar)
                continue

            # ============================================================
            # Subcritical isotherm
            # ============================================================

            try:
                phase = CP.PhaseSI(
                    "T",
                    temp_K,
                    "P",
                    pressure_pa,
                    refrigerant.name,
                )

            except (ValueError, RuntimeError):
                logger.debug(
                    "CoolProp could not determine phase: "
                    "refrigerant=%s, temperature=%s °C, pressure=%s bar",
                    ref_name,
                    amb_iso_temp,
                    p_bar,
                )
                continue

            if "liquid" in phase:
                h_l.append(h)
                p_l.append(p_bar)

            elif phase in [
                "gas",
                "supercritical",
                "supercritical liquid",
            ]:
                h_g.append(h)
                p_g.append(p_bar)

        # ====================================================================
        # Build final isotherm
        # ====================================================================

        if is_supercritical_temperature:

            # ------------------------------------------------------------
            # Supercritical:
            # one continuous curve, no boiling/dew point
            # ------------------------------------------------------------

            h_isotherm = h_g
            p_isotherm = p_g

        else:

            # ------------------------------------------------------------
            # Liquid side -> boiling point
            # ------------------------------------------------------------

            if h_boilingp is not None and p_boilingp is not None:
                h_l.insert(0, h_boilingp)
                p_l.insert(0, p_boilingp)

                h_l.reverse()
                p_l.reverse()

            # ------------------------------------------------------------
            # Gas side -> dew point
            # ------------------------------------------------------------

            if h_dewp is not None and p_dewp is not None:
                h_g.append(h_dewp)
                p_g.append(p_dewp)

                h_g.reverse()
                p_g.reverse()

            # ------------------------------------------------------------
            # Combine both sides
            # ------------------------------------------------------------

            h_isotherm = h_l + h_g
            p_isotherm = p_l + p_g

        # ====================================================================
        # Validate result
        # ====================================================================

        if not h_isotherm:
            logger.warning(
                "No valid points calculated for ambient isotherm: "
                "refrigerant=%s, temperature=%s °C",
                ref_name,
                amb_iso_temp,
            )
            return None

        logger.debug(
            "Ambient isotherm calculated successfully: "
            "refrigerant=%s, temperature=%s °C, points=%d, "
            "liquid_points=%d, gas_points=%d, supercritical=%s",
            ref_name,
            amb_iso_temp,
            len(h_isotherm),
            len(h_l),
            len(h_g),
            is_supercritical_temperature,
        )

        # ====================================================================
        # Return result
        # ====================================================================

        return IsothermRead(
            temperature=int(temp_K),
            h_isotherm=h_isotherm,
            p_isotherm=p_isotherm,
            h_boilingpoint=h_boilingp,
            p_boilingpoint=p_boilingp,
            h_dewpoint=h_dewp,
            p_dewpoint=p_dewp,
        )

    except (ValueError, RuntimeError):
        logger.exception(
            "CoolProp failed while calculating ambient isotherm: "
            "refrigerant=%s, temperature=%s °C",
            ref_name,
            amb_iso_temp,
        )
        return None

    except Exception:
        logger.exception(
            "Unexpected error while calculating ambient isotherm: "
            "refrigerant=%s, temperature=%s °C",
            ref_name,
            amb_iso_temp,
        )
        return None
           
              
def get_dome_line(refrigerant: RefrigerantRead) -> None:
       
       if refrigerant.T_crit is None:
              logger.error(
                     "Critical temperature is None. "
                     "Cannot calculate dome line: refrigerant=%s",
                     refrigerant.name,
              )
              return
       
       try:
              # ====================================================================
              # Generate temperatures between minimum temperature and critical point
              # ====================================================================
              
              T_min = float(refrigerant.T_min) # [K]
              T_max = float(refrigerant.T_crit) # [K]
              
              temperatures_k = np.linspace(T_min, T_max, MAX_PRESSURE_POINTS)
              
              logger.debug(
                     "Calculating dome line: refrigerant=%s, T_min=%s K, T_crit=%s K, points=%d",
                     refrigerant.name,
                     T_min,
                     T_max,
                     len(temperatures_k),
              )
       
       except (TypeError, ValueError, OverflowError):
              logger.exception(
                     "Failed to generate dome line temperatures: refrigerant=%s, T_min=%s, T_crit=%s",
                     refrigerant.name,
                     refrigerant.T_min,
                     refrigerant.T_crit,
              )
              return
       
       try:
              # ====================================================================
              # Calculate pressure lines
              # ====================================================================
              refrigerant.p_boilingline = [CP.PropsSI('P', 'T', T, 'Q', 0, refrigerant.name) / 1e5 for T in temperatures_k]
              refrigerant.p_dewline = [CP.PropsSI('P', 'T', T, 'Q', 1, refrigerant.name) / 1e5 for T in temperatures_k]
       
              # ====================================================================
              # Calculate enthalpy lines
              # ====================================================================
              refrigerant.h_boilingline = [(CP.PropsSI('H', 'T', T, 'Q', 0, refrigerant.name) / 1000) for T in temperatures_k]  # kJ/kg
              refrigerant.h_dewline = [(CP.PropsSI('H', 'T', T, 'Q', 1, refrigerant.name) / 1000) for T in temperatures_k]  # kJ/kg
              
              
              # ====================================================================
              # Adjust critical enthalpy if necessary
              # ====================================================================
              if (
                     refrigerant.h_crit is not None
                     and refrigerant.h_boilingline
                     and refrigerant.h_crit - refrigerant.h_boilingline[-1] <= 5
              ):
                     logger.debug(
                            "Adjusting critical enthalpy: refrigerant=%s, old_h_crit=%s, new_h_crit=%s",
                            refrigerant.name,
                            refrigerant.h_crit,
                            refrigerant.h_boilingline[-1],
                     )
                     
                     refrigerant.h_crit = refrigerant.h_boilingline[-1]
              
              logger.debug(
                     "Dome line calculated successfully: refrigerant=%s, points=%d",
                     refrigerant.name,
                     len(temperatures_k),
              )
               
       except (ValueError, RuntimeError):
                     logger.exception(
                            "CoolProp failed while calculating dome line: "
                            "refrigerant=%s, T_min=%s K, T_crit=%s K",
                            refrigerant.name,
                            T_min,
                            T_max
                            )
                     return
                    
       except Exception:
              logger.exception(
                     "Unexpected error while calculating dome line: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return
                     
              
              
def get_isovapor_lines(refrigerant: RefrigerantRead) -> None:
       logger.debug(
              "Calculating isovapor lines: refrigerant=%s",
              refrigerant.name,
       )

       try:
              # ====================================================================
              # Validierung der benötigten Siede- und Taulinien
              # ====================================================================
              if not refrigerant.h_boilingline or not refrigerant.h_dewline:
                     logger.warning(
                            "Cannot calculate isovapor lines: boiling/dew line data is missing: refrigerant=%s",
                            refrigerant.name,
                     )
                     return

              if len(refrigerant.h_boilingline) != len(refrigerant.h_dewline):
                     logger.error(
                            "Cannot calculate isovapor lines: boiling/dew line length mismatch: refrigerant=%s, boiling_points=%d, dew_points=%d",
                            refrigerant.name,
                            len(refrigerant.h_boilingline),
                            len(refrigerant.h_dewline),
                     )
                     return

              if len(refrigerant.p_boilingline) != len(refrigerant.h_boilingline):
                     logger.error(
                            "Cannot calculate isovapor lines: pressure/enthalpy line length mismatch: refrigerant=%s, pressures=%d, enthalpies=%d",
                            refrigerant.name,
                            len(refrigerant.p_boilingline),
                            len(refrigerant.h_boilingline),
                     )
                     return

              # ====================================================================
              # Generierung der Dampfgehaltwerte
              # ====================================================================
              steam_content_calc = [
                     0.1,
                     0.2,
                     0.3,
                     0.4,
                     0.5,
                     0.6,
                     0.7,
                     0.8,
                     0.9,
              ]

              # Werte für die Anzeige umkehren:
              # x=0.9 ... x=0.1
              steam_content_display: list[float] = list(
                     reversed(steam_content_calc)
              )

              # ====================================================================
              # Isovaporlinien berechnen
              # ====================================================================
              for index, x in enumerate(steam_content_calc):
                     h_isovapor: list[float] = [
                            x * (h_b - h_d) + h_d
                            for h_b, h_d in zip(
                                   refrigerant.h_boilingline,
                                   refrigerant.h_dewline,
                              )
                     ]

                     p_isovapor = refrigerant.p_boilingline

                     refrigerant.isovapors.append(
                            IsovaporRead(
                                   h_isovapor=h_isovapor,
                                   p_isovapor=p_isovapor,
                                   name=f"x={steam_content_display[index]}",
                            )
                     )

              logger.debug(
                     "Isovapor lines calculated successfully: "
                     "refrigerant=%s, lines=%d, points_per_line=%d",
                     refrigerant.name,
                     len(steam_content_calc),
                     len(refrigerant.h_boilingline),
              )

       except (ValueError, TypeError, IndexError):
              logger.exception(
                     "Invalid data while calculating isovapor lines: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return

       except Exception:
              logger.exception(
                     "Unexpected error while calculating isovapor lines: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return
              
               
def get_isentropic_lines(
       refrigerant: RefrigerantRead,
       pressures_bar,
) -> None:
       logger.debug(
              "Calculating isentropic lines: refrigerant=%s",
              refrigerant.name,
       )

       # ====================================================================
       # Validate refrigerant state
       # ====================================================================
       if refrigerant.T_crit is None or refrigerant.h_crit is None:
              logger.error(
                     "Cannot calculate isentropic lines: "
                     "critical temperature or enthalpy is missing: "
                     "refrigerant=%s, T_crit=%s, h_crit=%s",
                     refrigerant.name,
                     refrigerant.T_crit,
                     refrigerant.h_crit,
              )
              return

       try:
              # ====================================================================
              # Validate pressure points
              # ====================================================================
              pressures_bar = np.asarray(
                     pressures_bar,
                     dtype=float,
              )

              if pressures_bar.ndim != 1:
                     raise ValueError(
                            "pressures_bar must be a 1D sequence"
                     )

              if len(pressures_bar) == 0:
                     raise ValueError(
                            "pressures_bar must not be empty"
                     )

              if len(pressures_bar) > MAX_PRESSURE_POINTS:
                     raise ValueError(
                            f"Too many pressure points: "
                            f"{len(pressures_bar)} > {MAX_PRESSURE_POINTS}"
                     )

              if not np.all(np.isfinite(pressures_bar)):
                     raise ValueError(
                            "pressures_bar contains NaN or infinity"
                     )

              logger.debug(
                     "Pressure points validated: "
                     "refrigerant=%s, pressure_points=%d",
                     refrigerant.name,
                     len(pressures_bar),
              )

              # ====================================================================
              # Calculate minimum and maximum entropy
              # ====================================================================
              try:
                     s_min = (CP.PropsSI("S", "Q", 0,"T", refrigerant.T_crit * 0.99, refrigerant.name) / 1000)

              except (ValueError, RuntimeError):
                     logger.exception(
                            "CoolProp failed to calculate minimum entropy: "
                            "refrigerant=%s, T_crit=%s",
                            refrigerant.name,
                            refrigerant.T_crit,
                     )
                     return

              try:
                     s_max = (CP.PropsSI("S", "Q", 1, "T", refrigerant.T_min * 1.01, refrigerant.name) / 1000)

              except (ValueError, RuntimeError):
                     logger.exception(
                            "CoolProp failed to calculate maximum entropy: "
                            "refrigerant=%s, T_min=%s",
                            refrigerant.name,
                            refrigerant.T_min,
                     )
                     return

              if not math.isfinite(s_min) or not math.isfinite(s_max):
                     logger.error(
                            "Invalid entropy limits calculated: "
                            "refrigerant=%s, s_min=%s, s_max=%s",
                            refrigerant.name,
                            s_min,
                            s_max,
                     )
                     return

              if s_min >= s_max:
                     logger.error(
                            "Invalid entropy range: "
                            "refrigerant=%s, s_min=%s, s_max=%s",
                            refrigerant.name,
                            s_min,
                            s_max,
                     )
                     return

              logger.debug(
                     "Entropy range calculated: "
                     "refrigerant=%s, s_min=%.3f kJ/(kg K), "
                     "s_max=%.3f kJ/(kg K)",
                     refrigerant.name,
                     s_min,
                     s_max,
              )

              # ====================================================================
              # Generate entropy values
              # ====================================================================
              if refrigerant.name == "R717":
                     entropy_step = 0.1
              else:
                     entropy_step = 0.05

              entropy_start = math.ceil(s_min / 0.25) * 0.25

              val_s = np.arange(
                     entropy_start,
                     s_max * 1.21,
                     entropy_step,
              )

              if len(val_s) > MAX_ISENTROPES:
                     logger.warning(
                            "Too many isentropes requested: "
                            "refrigerant=%s, requested=%d, maximum=%d",
                            refrigerant.name,
                            len(val_s),
                            MAX_ISENTROPES,
                     )

                     val_s = val_s[:MAX_ISENTROPES]

              logger.debug(
                     "Entropy lines configured: "
                     "refrigerant=%s, lines=%d, step=%s",
                     refrigerant.name,
                     len(val_s),
                     entropy_step,
              )

              # ====================================================================
              # Convert pressure to Pascal
              # ====================================================================
              pressures_pa = pressures_bar * 1e5

              # ====================================================================
              # Calculate isentropic lines
              # ====================================================================
              calculated_lines = 0

              for s in val_s:
                     try:
                            h_isentrop = (CP.PropsSI("H", "P", pressures_pa, "S", s * 1000, refrigerant.name) / 1000
                            )

                     except (ValueError, RuntimeError):
                            logger.debug(
                                   "CoolProp could not calculate isentrope: "
                                   "refrigerant=%s, entropy=%.3f",
                                   refrigerant.name,
                                   s,
                            )
                            continue

                     finite_mask = np.isfinite(h_isentrop)

                     h_isentrop_no_inf = [
                            float(h)
                            for h, valid in zip(
                                   h_isentrop,
                                   finite_mask,
                            )
                            if valid
                     ]

                     p_isentrop_no_inf = [
                            float(p)
                            for p, valid in zip(
                                   pressures_bar,
                                   finite_mask,
                            )
                            if valid
                     ]

                     if not h_isentrop_no_inf:
                            logger.debug(
                                   "No valid points for isentrope: "
                                   "refrigerant=%s, entropy=%.3f",
                                   refrigerant.name,
                                   s,
                            )
                            continue

                     s_name = round(s / 0.05) * 0.05
                     s_digits = format(s_name, ".2f")

                     refrigerant.isentropics.append(
                            IsentropicRead(
                                   name=s_digits,
                                   h_isentropic=h_isentrop_no_inf,
                                   p_isentropic=p_isentrop_no_inf,
                            )
                     )

                     calculated_lines += 1

              # ====================================================================
              # Result logging
              # ====================================================================
              logger.debug(
                     "Isentropic lines calculated successfully: "
                     "refrigerant=%s, lines=%d, pressure_points=%d",
                     refrigerant.name,
                     calculated_lines,
                     len(pressures_bar),
              )

              if calculated_lines == 0:
                     logger.warning(
                            "No valid isentropic lines calculated: "
                            "refrigerant=%s",
                            refrigerant.name,
                     )

       except (ValueError, TypeError, OverflowError):
              logger.exception(
                     "Invalid input while calculating isentropic lines: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return

       except RuntimeError:
              logger.exception(
                     "CoolProp failed while calculating isentropic lines: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return

       except Exception:
              logger.exception(
                     "Unexpected error while calculating isentropic lines: "
                     "refrigerant=%s",
                     refrigerant.name,
              )
              return


def _validate_circuit_inputs(
       ref_name: str,
       evap_temp: float,
       cond_temp: float,
       superheat: float,
       subcool: float,
       efficiency: float,
) -> bool:

       if ref_name not in ALLOWED_REFRIGERANTS:
              logger.warning(
                     "Invalid refrigerant for refrigeration circuit: "
                     "refrigerant=%s, allowed=%s",
                     ref_name,
                     sorted(ALLOWED_REFRIGERANTS),
              )
              return False

       refrigerant = next(
              (ref for ref in _REFRIGERANTS if ref.name == ref_name),
              None,
       )
       
       if refrigerant is None:
              logger.warning(
                     "Invalid refrigerant for refrigeration circuit: "
                     "refrigerant=%s, allowed=%s",
                     ref_name,
                     sorted(ALLOWED_REFRIGERANTS),
              )
              return False
       
       values = (
              evap_temp,
              cond_temp,
              superheat,
              subcool,
              efficiency,
       )

       if not all(math.isfinite(v) for v in values):
              logger.warning(
                     "Non-finite refrigeration circuit input: "
                     "refrigerant=%s, evap_temp=%s, cond_temp=%s, "
                     "superheat=%s, subcool=%s, efficiency=%s",
                     ref_name,
                     evap_temp,
                     cond_temp,
                     superheat,
                     subcool,
                     efficiency,
              )
              return False

       if not refrigerant.min_evap_temp <= evap_temp <= MAX_EVAP_TEMP:
              logger.warning(
                     "Evaporation temperature out of range: "
                     "refrigerant=%s, evap_temp=%s °C, allowed_range=[%s, %s] °C",
                     ref_name,
                     evap_temp,
                     refrigerant.min_evap_temp,
                     MAX_EVAP_TEMP,
              )
              return False

       if not MIN_COND_TEMP <= cond_temp <= refrigerant.max_cond_temp:
              logger.warning(
                     "Condensation temperature out of range: "
                     "refrigerant=%s, cond_temp=%s °C, allowed_range=[%s, %s] °C",
                     ref_name,
                     cond_temp,
                     MIN_COND_TEMP,
                     refrigerant.max_cond_temp,
              )
              return False

       if not MIN_SUPERHEAT <= superheat <= MAX_SUPERHEAT:
              logger.warning(
                     "Superheat out of range: "
                     "refrigerant=%s, superheat=%s K, allowed_range=[%s, %s] K",
                     ref_name,
                     superheat,
                     MIN_SUPERHEAT,
                     MAX_SUPERHEAT,
              )
              return False

       if not MIN_SUBCOOL <= subcool <= MAX_SUBCOOL:
              logger.warning(
                     "Subcooling out of range: "
                     "refrigerant=%s, subcool=%s K, allowed_range=[%s, %s] K",
                     ref_name,
                     subcool,
                     MIN_SUBCOOL,
                     MAX_SUBCOOL,
              )
              return False

       if not MIN_EFFICIENCY <= efficiency <= MAX_EFFICIENCY:
              logger.warning(
                     "Compressor efficiency out of range: "
                     "refrigerant=%s, efficiency=%s, allowed_range=[%s, %s]",
                     ref_name,
                     efficiency,
                     MIN_EFFICIENCY,
                     MAX_EFFICIENCY,
              )
              return False

       if evap_temp >= cond_temp:
              logger.warning(
                     "Invalid refrigeration circuit temperatures: "
                     "evaporation temperature must be lower than condensation "
                     "temperature: refrigerant=%s, evap_temp=%s °C, "
                     "cond_temp=%s °C",
                     ref_name,
                     evap_temp,
                     cond_temp,
              )
              return False

       logger.debug(
              "Refrigeration circuit inputs validated successfully: "
              "refrigerant=%s, evap_temp=%s °C, cond_temp=%s °C, "
              "superheat=%s K, subcool=%s K, efficiency=%s",
              ref_name,
              evap_temp,
              cond_temp,
              superheat,
              subcool,
              efficiency,
       )
       return True


def get_refrigeration_circuit(
       ref_name: str,
       evap_temp: float,
       cond_temp: float,
       superheat: float,
       subcool: float,
       efficiency: float,
) -> RefrigeratorCircuitRead | None:

       logger.debug(
              "Starting refrigeration circuit calculation: "
              "refrigerant=%s, evap_temp=%s °C, cond_temp=%s °C, "
              "superheat=%s K, subcool=%s K, efficiency=%s",
              ref_name,
              evap_temp,
              cond_temp,
              superheat,
              subcool,
              efficiency,
       )

       # ====================================================================
       # Validate input parameters
       # ====================================================================
       if not _validate_circuit_inputs(
              ref_name,
              evap_temp,
              cond_temp,
              superheat,
              subcool,
              efficiency,
       ):
              logger.warning(
                     "Refrigeration circuit calculation aborted due to "
                     "invalid input: refrigerant=%s",
                     ref_name,
              )
              return None

       values = (
              evap_temp,
              cond_temp,
              superheat,
              subcool,
              efficiency,
       )

       if not all(math.isfinite(value) for value in values):
              logger.warning(
                     "Refrigeration circuit calculation aborted due to "
                     "non-finite input: refrigerant=%s, "
                     "evap_temp=%s, cond_temp=%s, superheat=%s, "
                     "subcool=%s, efficiency=%s",
                     ref_name,
                     evap_temp,
                     cond_temp,
                     superheat,
                     subcool,
                     efficiency,
              )
              return None

       try:
              # ====================================================================
              # Resolve CoolProp refrigerant name
              # ====================================================================
              coolprop_ref_name = _get_coolprop_name(
                     ref_name=ref_name
              )

              logger.debug(
                     "Resolved refrigerant name: "
                     "input=%s, CoolProp=%s",
                     ref_name,
                     coolprop_ref_name,
              )

              # ====================================================================
              # Point 1: Evaporator outlet / compressor inlet
              # ====================================================================
              p_1 = CP.PropsSI("P", "T", evap_temp + 273.15, "Q", 1, coolprop_ref_name)
              roh_1 = CP.PropsSI("D", "T", evap_temp + 273.15, "Q", 1, coolprop_ref_name)

              if superheat == 0:
                     h_1 = CP.PropsSI("H", "T", evap_temp + 273.15, "P|gas", p_1, coolprop_ref_name)
              else:
                     h_1 = CP.PropsSI("H", "T", evap_temp + superheat + 273.15, "P", p_1, coolprop_ref_name)

              t_1 = evap_temp + superheat

              logger.debug(
                     "State point 1 calculated: "
                     "refrigerant=%s, p1=%.3f bar, h1=%.3f kJ/kg, "
                     "t1=%.3f °C, rho1=%.3f kg/m³",
                     ref_name,
                     p_1 / 1e5,
                     h_1 / 1000,
                     t_1,
                     roh_1,
              )

              # ====================================================================
              # Point 3: Condenser outlet / expansion valve inlet
              # ====================================================================
              if coolprop_ref_name == "R744" and cond_temp > 30.5:
                     optimum_high_pressure = (2.7 * cond_temp - 6) * 10**5

                     p_3 = optimum_high_pressure
                     roh_3 = CP.PropsSI("D", "T", cond_temp + 273.15, "P", p_3, coolprop_ref_name)

                     logger.debug(
                            "Using calculated optimum high pressure "
                            "for CO2: refrigerant=%s, cond_temp=%.2f °C, "
                            "p3=%.3f bar, rho3=%.3f kg/m³",
                            ref_name,
                            cond_temp,
                            p_3 / 1e5,
                            roh_3,
                     )

              else:
                     p_3 = CP.PropsSI("P", "T", cond_temp + 273.15, "Q", 0, coolprop_ref_name)
                     roh_3 = CP.PropsSI("D", "T", cond_temp + 273.15, "Q", 0, coolprop_ref_name)

              if coolprop_ref_name != "R744" and subcool == 0:
                     h_3 = CP.PropsSI("H", "T|liquid", cond_temp + 273.15, "P", p_3, coolprop_ref_name)

              if coolprop_ref_name != "R744" and subcool != 0:
                     h_3 = CP.PropsSI("H", "T|liquid", cond_temp - subcool + 273.15, "P", p_3, coolprop_ref_name)

              if coolprop_ref_name == "R744" and cond_temp < 30.9:
                     h_3 = CP.PropsSI("H", "T|liquid", cond_temp - subcool + 273.15, "P", p_3, coolprop_ref_name)

              if coolprop_ref_name == "R744" and cond_temp > 30.9:
                     h_3 = CP.PropsSI("H", "T", cond_temp - subcool + 273.15, "P", p_3, coolprop_ref_name)

              t_3 = cond_temp - subcool

              logger.debug(
                     "State point 3 calculated: "
                     "refrigerant=%s, p3=%.3f bar, h3=%.3f kJ/kg, "
                     "t3=%.3f °C, rho3=%.3f kg/m³",
                     ref_name,
                     p_3 / 1e5,
                     h_3 / 1000,
                     t_3,
                     roh_3,
              )

              # ====================================================================
              # Point 2: Compressor outlet
              # ====================================================================
              p_2 = p_3

              if superheat == 0:
                     s_2 = CP.PropsSI("S", "P|gas", p_1, "T", evap_temp + 273.15, coolprop_ref_name)
              else:
                     s_2 = CP.PropsSI("S", "P", p_1, "T", evap_temp + superheat + 273.15, coolprop_ref_name)

              t_isentrop = CP.PropsSI("T", "P", p_2, "S", s_2, coolprop_ref_name)
              h_isentrop = CP.PropsSI("H", "T", t_isentrop, "P|gas", p_2, coolprop_ref_name)
              
              h_2 = ((h_isentrop - h_1) / efficiency) + h_1
              t_2 = (CP.PropsSI("T", "P", p_2, "H", h_2, coolprop_ref_name) - 273.15)
              roh_2 = CP.PropsSI("D", "P", p_2, "H", h_2, coolprop_ref_name)
              
              logger.debug(
                     "State point 2 calculated: "
                     "refrigerant=%s, p2=%.3f bar, h2=%.3f kJ/kg, "
                     "rho2=%.3f, t2=%.3f °C, efficiency=%.3f",
                     ref_name,
                     p_2 / 1e5,
                     h_2 / 1000,
                     roh_2,
                     t_2,
                     efficiency,
              )

              # ====================================================================
              # Point 4: Expansion valve outlet
              # ====================================================================
              t_4 = evap_temp
              roh_4 = CP.PropsSI("D", "H", h_3, "P", p_1, coolprop_ref_name)

              logger.debug(
                     "State point 4 calculated: "
                     "refrigerant=%s, p4=%.3f bar, h4=%.3f kJ/kg, "
                     "t4=%.3f °C",
                     ref_name,
                     p_1 / 1e5,
                     h_3 / 1000,
                     t_4,
              )

              # ====================================================================
              # Build refrigeration circuit
              # ====================================================================
              circuit = RefrigeratorCircuitRead(
                     p1=p_1 / 10**5,
                     h1=h_1 / 1000,
                     t1=t_1,
                     roh1=roh_1,
                     
                     p2=p_2 / 10**5,
                     h2=h_2 / 1000,
                     t2=t_2,
                     roh2=roh_2,
                     
                     p3=p_3 / 10**5,
                     h3=h_3 / 1000,
                     t3=t_3,
                     roh3=roh_3,
                     
                     p4=p_1 / 10**5,
                     h4=h_3 / 1000,
                     t4=t_4,
                     roh4=roh_4
              )

              logger.debug(
                     "Refrigeration circuit calculated successfully: "
                     "refrigerant=%s, evap_temp=%s °C, cond_temp=%s °C",
                     ref_name,
                     evap_temp,
                     cond_temp,
              )

              return circuit

       except (ValueError, RuntimeError):
              logger.exception(
                     "CoolProp failed while calculating refrigeration "
                     "circuit: refrigerant=%s, evap_temp=%s °C, "
                     "cond_temp=%s °C, superheat=%s K, subcool=%s K, "
                     "efficiency=%s",
                     ref_name,
                     evap_temp,
                     cond_temp,
                     superheat,
                     subcool,
                     efficiency,
              )
              return None

       except Exception:
              logger.exception(
                     "Unexpected error while calculating refrigeration "
                     "circuit: refrigerant=%s, evap_temp=%s °C, "
                     "cond_temp=%s °C, superheat=%s K, subcool=%s K, "
                     "efficiency=%s",
                     ref_name,
                     evap_temp,
                     cond_temp,
                     superheat,
                     subcool,
                     efficiency,
              )
              return None