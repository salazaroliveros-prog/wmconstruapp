/**
 * Lógica fiscal de planillas para Guatemala.
 * Cálculos de IGSS (Instituto Guatemalteco de Seguridad Social) y ISR (Impuesto sobre la Renta).
 * Todas las cantidades en GTQ.
 */

export interface PayrollCalculation {
  /** Gross salary (bruto) */
  gross: number
  /** Days worked in the period */
  daysWorked: number
  /** Days absent in the period */
  daysAbsent: number
  /** Net salary after deductions */
  net: number
  /** IGSS employee contribution (4.83% descontado al empleado) */
  igssEmployee: number
  /** IGSS employer contribution (12.67% sobre base) */
  igssEmployer: number
  /** Total IGSS (employee + employer) */
  igssTotal: number
  /** Deducción por concepto de prima de riesgo (2% sobre base IGSS) */
  riesgo: number
  /** ISR (Impuesto sobre la Renta) calculado por escala progresiva */
  isr: number
  /** Salario base para IGSS (máximo Q12,000 según normativa) */
  igssBase: number
  /** Periodo en días (usualmente 30 por mes o días efectivos) */
  periodDays: number
}

/**
 * Calcula la planilla completa para un empleado guatemalteco.
 * @param gross Monto bruto mensual en GTQ
 * @param daysWorked Días efectivamente trabajados
 * @param daysAbsent Días de ausencia (licencia, enfermedad, etc.)
 * @param periodDays Días totales del periodo (30 por defecto, o 365/12 ≈ 30.4 para mensual)
 */
export const calculatePayroll = (
  gross: number,
  daysWorked: number,
  daysAbsent: number,
  periodDays = 30
): PayrollCalculation => {
  // ==========================================
  // 1. BASE PARA IGSS
  // ==========================================
  // El salario base para IGSS tiene un límite de Q12,000 mensuales (2024)
  // y el cálculo diario es gross / periodDays
  const dailyRate = gross / periodDays
  const igssBase = Math.min(gross, 12000) // Límite máximo de base

  // ==========================================
  // 2. COTIZACIONES IGSS
  // ==========================================
  // Empleado: 4.83% sobre igssBase (2.0% riesgo + 1.0% maternidad + 1.83% vejez/muerte)
  // Empleador: 12.67% sobre igssBase (2.0% riesgo + 10.67% salud y prestaciones)
  // Desglose empleado: 2.0% riesgo + 1.0% maternidad + 1.83% vejez/muerte = 4.83%
  // Desglose empleador: 2.0% riesgo + 10.67% salud/prestaciones = 12.67%

  const igssEmployee = Math.round(igssBase * 0.0483) // 4.83% descontado al empleado
  const igssEmployer = Math.round(igssBase * 0.1267) // 12.67% pago del empleador
  const igssTotal = igssEmployee + igssEmployer

  // ==========================================
  // 3. BASE PARA CÁLCULO DE DIAS
  // ==========================================
  // La base diaria se usa para proporcionalizar si no trabajó todo el periodo
  const workedDays = Math.max(daysWorked, 0) // asegurar que no sea negativo
  const absentDays = Math.max(daysAbsent, 0)

  // ==========================================
  // 4. CÁLCULO DE ISR (Impuesto sobre la Renta)
  // Guatemala escala progresiva (2024):
  // - Hasta Q7,992: 0%
  // - De Q7,993 a Q15,000: 5% sobre el excedente
  // - De Q15,001 a Q25,000: Q350 + 10% sobre el excedente de Q15,000
  // - De Q25,001 a Q40,000: Q1,650 + 15% sobre el excedente de Q25,000
  // - Sobre Q40,000: Q3,150 + 20% sobre el excedente
  // ------------------------------------------
  // Para simplificar y que funcione con el salario mensual bruto:
  // Calculamos sobre el salario NETO antes ISR (gross - igssEmployee - risk)
  // ------------------------------------------

  // Base imponible: gross - IGSS employee - riesgo (2% employer risk, pero el employee ya lo pagó)
  // Para ISR usamos: gross - igssEmployee (ya que el empleado descontó su parte)
  // Pero la ley guatemalteca calcula ISR sobre la remuneración total después de las deducciones obligatorias
  const remunerationAfterIGSS = gross - igssEmployee

  // Aplicamos el descuento por riesgo sobre la base IGSS para ser más preciso
  // El riesgo es 2% sobre igssBase, y quien lo paga puede ser empleado o empleador según convenio
  // Para este cálculo, descontamos 2% adicional sobre la base para obtener ingreso gravable
  const riskAmount = Math.round(igssBase * 0.02)
  const taxableIncome = remunerationAfterIGSS - riskAmount

  // Asegurar que no sea negativo
  const positiveTaxable = Math.max(taxableIncome, 0)

  // Escala ISR 2024:
  let isr = 0
  const minimumNonTaxable = 7992 // Q7,992 mensuales - no imponible

  if (positiveTaxable <= minimumNonTaxable) {
    isr = 0
  } else if (positiveTaxable <= 15000) {
    isr = Math.round((positiveTaxable - minimumNonTaxable) * 0.05)
  } else if (positiveTaxable <= 25000) {
    isr = Math.round(350 + (positiveTaxable - 15000) * 0.10)
  } else if (positiveTaxable <= 40000) {
    isr = Math.round(1650 + (positiveTaxable - 25000) * 0.15)
  } else {
    isr = Math.round(3150 + (positiveTaxable - 40000) * 0.20)
  }

  // ==========================================
  // 5. CÁLCULO DEL SALARIO NETO
  // ==========================================
  // Neto = Gross - IGSS employee - Risk - ISR
  // Nota: El empleador paga IGSS employer y riesgo empleador, pero esos no reducen el salario neto del empleado
  const net = Math.round(gross - igssEmployee - riskAmount - isr)

  return {
    gross,
    daysWorked,
    daysAbsent,
    net,
    igssEmployee,
    igssEmployer,
    igssTotal,
    riesgo: riskAmount,
    isr,
    igssBase,
    periodDays,
  }
}

/**
 * Calcula lote completo de planillas para múltiples empleados.
 * @param records Array de registros con gross, daysWorked, daysAbsent
 * @returns Array de cálculos individuales + totales
 */
export const calculatePayrollBatch = (
  records: {
    gross: number
    daysWorked: number
    daysAbsent: number
  }[]
): Array<PayrollCalculation> => {
  return records.map((record) =>
    calculatePayroll(record.gross, record.daysWorked, record.daysAbsent)
  )
}

/**
 * Obtiene resumen consolidado de un lote de planillas.
 */
export const calculatePayrollSummary = (
  records: {
    gross: number
    daysWorked: number
    daysAbsent: number
  }[]
) => {
  const calculations = calculatePayrollBatch(records)

  const totalGross = calculations.reduce((sum, c) => sum + c.gross, 0)
  const totalIGSSEmployee = calculations.reduce((sum, c) => sum + c.igssEmployee, 0)
  const totalIGSSEmployer = calculations.reduce((sum, c) => sum + c.igssEmployer, 0)
  const totalRisk = calculations.reduce((sum, c) => sum + c.riesgo, 0)
  const totalISR = calculations.reduce((sum, c) => sum + c.isr, 0)
  const totalNet = calculations.reduce((sum, c) => sum + c.net, 0)

  const avgDaysWorked =
    calculations.length > 0
      ? Math.round(
          calculations.reduce((sum, c) => sum + c.daysWorked, 0) / calculations.length
        )
      : 0

  return {
    totalGross,
    totalIGSSEmployee,
    totalIGSSEmployer,
    totalIGSS: totalIGSSEmployee + totalIGSSEmployer,
    totalRisk,
    totalISR,
    totalNet,
    totalEmployees: calculations.length,
    avgDaysWorked,
    calculations,
  }
}
