// Propósito: Implementación del archivo printNotaSoapie.ts.
// Responsable de mantener separadas las reglas de este archivo.

import type { NotaEnfermeria, Patient, PlanCuidadoNota, SignosVitales } from '@/types'
import { camposObligatoriosDeServicio } from './vitalesConfig'
import { extractWongBakerScore, removeWongBakerMarker, wongBakerFace } from './wongBaker'

/**


 * Implementa la operación "escapeHtml".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**


 * Implementa la operación "valueOrDash".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function valueOrDash(value: unknown): string {
  const text = String(value ?? '').trim()
  return text ? escapeHtml(text) : '—'
}

/**


 * Implementa la operación "textBlock".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function textBlock(text?: string): string {
  const value = String(text ?? '').trim()
  return value ? escapeHtml(value) : '<span class="empty">Sin registro</span>'
}

/**


 * Implementa la operación "freeAnalysisText".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function freeAnalysisText(analysis?: string): string {
  const marker = /\n\s*\[DIAGNOSTICOS NANDA\]\s*/i
  const markerIndex = String(analysis ?? '').search(marker)
  return markerIndex < 0 ? String(analysis ?? '').trim() : String(analysis ?? '').slice(0, markerIndex).trim()
}

/**


 * Implementa la operación "renderRequiredVitals".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function renderRequiredVitals(nota: NotaEnfermeria): string {
  if (!nota.signosVitales) return ''

  const fields: Record<string, { label: string; unit: string }> = {
    peso: { label: 'Peso', unit: 'kg' },
    talla: { label: 'Talla', unit: 'cm' },
    pCefalico: { label: 'P. cef.', unit: 'cm' },
    pAbdominal: { label: 'P. abd.', unit: 'cm' },
    hemoglucotest: { label: 'HGT', unit: 'mg/dL' },
    presionArterial: { label: 'PA', unit: 'mmHg' },
    frecuenciaCardiaca: { label: 'FC', unit: 'lpm' },
    frecuenciaRespiratoria: { label: 'FR', unit: 'rpm' },
    temperatura: { label: 'T', unit: '°C' },
    saturacionOxigeno: { label: 'Sat. oxígeno', unit: '%' },
  }
  const requiredFields = camposObligatoriosDeServicio(
    nota.servicioId == null ? null : String(nota.servicioId),
  )
  const values = requiredFields
    .filter(key => fields[key] && String(nota.signosVitales?.[key as keyof SignosVitales] ?? '').trim())
    .map(key => {
      const field = fields[key]
      const value = nota.signosVitales?.[key as keyof SignosVitales]
      return `<span><strong>${field.label}:</strong> ${valueOrDash(value)} ${field.unit}</span>`
    })

  return values.length ? `<div class="vital-line"><strong>Signos vitales:</strong> ${values.join(' · ')}</div>` : ''
}

/**


 * Implementa la operación "renderWongBakerScale".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function renderWongBakerScale(score: number | null | undefined): string {
  const selectedFace = wongBakerFace(score)
  if (!selectedFace) return ''

  return `<p class="pain-scale"><strong>Escala Wong-Baker:</strong> ${selectedFace.score}/10 — ${valueOrDash(selectedFace.meaning)}</p>`
}

/**


 * Implementa la operación "renderPlanServices".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function renderPlanServices(nota: NotaEnfermeria): string {
  const servicios = nota.serviciosPlanificados || []
  if (!servicios.length) return ''

  const rows = servicios.map(servicio => (
    `<li><strong>${valueOrDash(servicio.codigo)}</strong> — ${valueOrDash(servicio.nombre)} · <strong>Cantidad:</strong> ${valueOrDash(servicio.cantidad ?? 1)} · <strong>CIE-10:</strong> ${valueOrDash(servicio.codigoCIE10)}</li>`
  )).join('')
  return `<div class="planned-services"><strong>Servicios planificados:</strong><ul>${rows}</ul></div>`
}

/**


 * Implementa la operación "renderCarePlan".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function renderCarePlan(plans: PlanCuidadoNota[] | undefined, key: 'analysis' | 'plan' | 'intervention'): string {
  if (!plans?.length) return ''

  const blocks = plans.map(plan => {
    if (key === 'analysis') {
      return `<p><strong>NANDA ${valueOrDash(plan.codigoNANDA)}:</strong> ${valueOrDash(plan.diagnostico)}${plan.comentario ? `<br>${valueOrDash(plan.comentario)}` : ''}</p>`
    }

    if (key === 'plan') {
      const outcomes = (plan.noc || []).map(noc => {
        const meta = plan.nocMetas?.[noc.id]
        return `<li><strong>NOC ${valueOrDash(noc.codigo)}:</strong> ${valueOrDash(noc.resultado)}${meta ? ` — Meta: ${valueOrDash(meta)}` : ''}</li>`
      }).join('')
      return outcomes ? `<p><strong>Resultados esperados (NOC)</strong></p><ul>${outcomes}</ul>` : ''
    }

    const interventions = (plan.nic || []).map(nic => {
      const completed = plan.nicRealizadasIds?.includes(nic.id) || false
      const reason = plan.nicNoRealizadas?.[nic.id] || ''
      const status = completed ? 'Realizada' : reason ? `No realizada: ${valueOrDash(reason)}` : 'Sin registrar'
      return `<li><strong>NIC ${valueOrDash(nic.codigo)}:</strong> ${valueOrDash(nic.intervencion)} <span class="status">(${status})</span></li>`
    }).join('')
    return interventions ? `<p><strong>Intervenciones (NIC)</strong></p><ul>${interventions}</ul>` : ''
  }).filter(Boolean)

  return blocks.join('')
}

/**


 * Implementa la operación "soapRow".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


function soapRow(letter: string, content: string): string {
  return `<tr class="soap-row"><th class="soap-letter">${letter}</th><td>${content}</td></tr>`
}

/**


 * Implementa la operación "printNotaSoapie".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


export function printNotaSoapie(nota: NotaEnfermeria, patient: Patient): boolean {
  if (!nota.isFirmada) {
    throw new Error('Solo se pueden imprimir notas firmadas.')
  }

  const printWindow = window.open('', '_blank')
  if (!printWindow) return false

  const patientName = patient.nombreCompleto || `${patient.nombre} ${patient.apellido}`.trim()
  const bedCode = patient.cama || patient.habitacion
  const carePlanAnalysis = renderCarePlan(nota.planCuidados, 'analysis')
  const objectiveContent = [textBlock(nota.objetivo), renderRequiredVitals(nota)].filter(Boolean).join('<br>')
  const analysisText = freeAnalysisText(nota.analisis)
  const analysisContent = nota.planCuidados?.length
    ? `${analysisText ? textBlock(analysisText) : ''}${carePlanAnalysis}`
    : textBlock(nota.analisis)
  const planContent = removeWongBakerMarker(nota.plan || '')
  const painScale = renderWongBakerScale(
    nota.wongBakerInicio ?? nota.wongBakerScore ?? extractWongBakerScore(nota.plan || ''),
  )
  const evalPainScale = renderWongBakerScale(nota.wongBakerEvaluacion ?? null)
  const logoUrl = new URL(`${import.meta.env.BASE_URL}logo.webp`, window.location.href).href
  const html = `<!doctype html>
  <html lang="es">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <base href="${escapeHtml(new URL(import.meta.env.BASE_URL, window.location.href).href)}">
      <title></title>
      <style>
        @page { size: A4; margin: 0; }
        * { box-sizing: border-box; }
        body { color: #172033; font: 9pt Arial, sans-serif; margin: 0; }
        .print-header { min-height: 14mm; position: relative; }
        h1 { font-size: 14pt; letter-spacing: 0.04em; margin: 0 0 2mm; padding: 2mm 35mm 0; text-align: center; }
        .logo { height: 12mm; object-fit: contain; position: absolute; right: 0; top: 0; width: 32mm; }
        .identity { border: 1px solid #334155; display: grid; grid-template-columns: 2fr 0.85fr 1fr 1fr; margin-bottom: 3mm; }
        .identity div { border: 1px solid #cbd5e1; min-width: 0; overflow-wrap: anywhere; padding: 1mm 1.5mm; }
        .label { color: #475569; display: block; font-size: 6pt; font-weight: bold; margin-bottom: 0.5mm; text-transform: uppercase; }
        .soap { border-collapse: collapse; table-layout: fixed; width: 100%; }
        .soap tr { break-inside: avoid; }
        .soap th, .soap td { border: 1px solid #475569; padding: 2mm; vertical-align: top; }
        .soap-letter { font-size: 13pt; font-weight: normal; text-align: center; vertical-align: middle !important; width: 12mm; }
        .soap td { font-size: 8pt; line-height: 1.2; overflow-wrap: anywhere; white-space: pre-wrap; }
        .soap td ul { margin: 1mm 0 1mm 4mm; padding-left: 3mm; }
        .soap td p { margin: 1mm 0; }
        .vital-line { font-size: 7pt; margin-top: 1.5mm; white-space: nowrap; }
        .status { color: #475569; font-size: 7pt; }
        .pain-scale { margin: 1mm 0; }
        .planned-services { margin-top: 1.5mm; }
        .planned-services ul { margin: 0.5mm 0 0 4mm; padding-left: 3mm; }
        .empty { color: #64748b; font-style: italic; }
        .signature { break-inside: avoid; margin-top: 14mm; }
        .signature-info { font-size: 8pt; margin-bottom: 14mm; text-align: center; }
        .signature-lines { align-items: end; display: grid; gap: 20mm; grid-template-columns: 1fr 1fr; text-align: center; }
        .signature-lines > div { border: 0; font-size: 8pt; padding: 0; }
        .signature-lines > .signature-mark { border: 0; padding: 0; }
        .signature-nurse-name { display: block; font-size: 9pt; font-weight: bold; line-height: 1.2; min-height: 6mm; padding-bottom: 1mm; }
        .signature-mark .signature-name {
          color: #172554;
          display: block;
          font-family: "Segoe Script", "Brush Script MT", cursive;
          font-size: 17pt;
          font-style: italic;
          line-height: 1.2;
          overflow-wrap: anywhere;
          transform: rotate(-3deg);
        }
        .signature-baseline { border-top: 1px solid #334155; display: block; margin-top: 1mm; }
        .signature-caption {
          color: #64748b;
          display: block;
          font-size: 6.5pt;
          font-style: normal;
          margin-top: 1.5mm;
          text-transform: uppercase;
        }
        @media print { body { padding: 9mm; } }
        @media screen { body { margin: 8mm auto; max-width: 192mm; } }
      </style>
    </head>
    <body>
      <header class="print-header">
        <h1>NOTA DE ENFERMERÍA N.º ${valueOrDash(nota.id)}</h1>
        <img class="logo" src="${escapeHtml(logoUrl)}" alt="Logo">
      </header>
      <div class="identity">
        <div><span class="label">Paciente</span>${valueOrDash(patientName)}</div>
        <div><span class="label">Código de cama</span>${valueOrDash(bedCode)}</div>
        <div><span class="label">DNI / identificación</span>${valueOrDash(patient.dni)}</div>
        <div><span class="label">Historia clínica</span>${valueOrDash(patient.historiaClinica)}</div>
        <div><span class="label">Cuenta</span>${valueOrDash(patient.numCuenta)}</div>
        <div><span class="label">Edad</span>${valueOrDash(patient.edadDescripcion ? `${patient.edad} ${patient.edadDescripcion}` : `${patient.edad} años`)}</div>
        <div><span class="label">Sexo</span>${patient.genero === 'F' ? 'Femenino' : patient.genero === 'M' ? 'Masculino' : '—'}</div>
        <div><span class="label">Servicio</span>${valueOrDash(nota.servicio || patient.servicio)}</div>
      </div>
      <table class="soap">
        <tbody>
          ${soapRow('S', textBlock(nota.subjetivo))}
          ${soapRow('O', objectiveContent)}
          ${soapRow('A', analysisContent)}
          ${soapRow('P', `${textBlock(planContent)}${painScale}${renderPlanServices(nota)}`)}
          ${soapRow('I', textBlock(nota.intervencion))}
          ${soapRow('E', `${textBlock(nota.evaluacion)}${evalPainScale}`)}
        </tbody>
      </table>
      <footer class="signature">
        <p class="signature-info"><strong>Enfermero/a:</strong> ${valueOrDash(nota.enfermera)}</p>
        <div class="signature-lines">
          <div>
            <span class="signature-nurse-name">${valueOrDash(nota.enfermera)}</span>
            <span class="signature-baseline"></span>
            <span class="signature-caption">Nombre del/de la enfermero/a</span>
          </div>
          <div class="signature-mark">
            <span class="signature-name">${valueOrDash(nota.enfermera)}</span>
            <span class="signature-baseline"></span>
            <span class="signature-caption">Firma simulada · sin validación digital</span>
          </div>
        </div>
      </footer>
    </body>
  </html>`

  printWindow.document.open()
  printWindow.document.write(html)
  printWindow.document.close()
  const printWhenReady = () => {
    printWindow.focus()
    printWindow.print()
  }
  const logo = printWindow.document.querySelector<HTMLImageElement>('.logo')
  if (!logo || logo.complete) {
    printWindow.requestAnimationFrame(printWhenReady)
  } else {
    logo.addEventListener('load', printWhenReady, { once: true })
    logo.addEventListener('error', printWhenReady, { once: true })
  }

  return true
}
