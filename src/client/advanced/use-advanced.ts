/** 增强面板的状态与动作：所有宿主请求只在这里发；默认收起时不发任何请求。 */
import { useEffect, useRef, useState } from 'react'

import type { CourseKind } from '../../model/course/types.js'
import type { AdvancedDesign, AdvancedSummary, AuditMaterial, DesignKind, MaterialRole } from '../../model/advanced.js'
import { putBook, putPhotos, putTextBook } from '../book/tray.js'
import { request } from '../request.js'
import { getDesign, messageOf, postDesign } from './api.js'
import type { BookImportReply, DesignReply, DesignsReply, LinkCheckReply, LinkConflict, RemoveReply } from './api.js'
import { MAX_MATERIALS, advancedBusyLabel, isPictureFile, isTextFile, stageStep } from './labels.js'
import type { ShelfBook, StudyTopicBrief } from './labels.js'
import type { EditPatch } from './node-editor.js'
import { useChapterOrder } from './use-chapter-order.js'
import { useAdvancedCourse } from './use-advanced-course.js'
import { useAdvancedResearch } from './use-advanced-research.js'

export function useAdvancedPanel(seedTopic: string, seedKind: CourseKind) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [designs, setDesigns] = useState<readonly AdvancedSummary[]>([])
  const [design, setDesign] = useState<AdvancedDesign | null>(null)
  const [creating, setCreating] = useState(false)
  const [topic, setTopic] = useState('')
  const [kind, setKind] = useState<DesignKind>('short')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<'audit' | 'blueprint' | 'route' | 'exam' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [books, setBooks] = useState<readonly ShelfBook[]>([])
  const [pendingOcrBook, setPendingOcrBook] = useState<ShelfBook | null>(null)
  const [topics, setTopics] = useState<readonly StudyTopicBrief[]>([])
  const [pendingLink, setPendingLink] = useState<{ readonly sessionId: string; readonly conflicts: readonly LinkConflict[] } | null>(null)

  const [role, setRole] = useState<MaterialRole | 'auto'>('auto')
  const [pasted, setPasted] = useState('')
  const [pastedName, setPastedName] = useState('')
  const fileInput = useRef<HTMLInputElement | null>(null)

  const [view, setView] = useState<'map' | 'table'>('map')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editSaved, setEditSaved] = useState<string | null>(null)
  const [intake, setIntake] = useState({ foundation: '', goal: '', examRequirement: '', timeAvailable: '' })

  useEffect(() => {
    setIntake({
      foundation: design?.intake?.foundation ?? '',
      goal: design?.intake?.goal ?? '',
      examRequirement: design?.intake?.examRequirement ?? '',
      timeAvailable: design?.intake?.timeAvailable ?? '',
    })
  }, [design?.id, design?.intake])
  useEffect(() => {
    if (!open || design === null || (busy !== 'audit' && busy !== 'blueprint')) return undefined
    const id = design.id
    let alive = true
    const timer = setInterval(() => {
      void getDesign<DesignReply>(`/design?id=${encodeURIComponent(id)}`, 20_000).then((reply) => {
        if (alive) setDesign((current) => (current?.id === id ? reply.design : current))
      }).catch(() => undefined)
    }, 2_500)
    return () => { alive = false; clearInterval(timer) }
  }, [open, busy, design?.id])

  const refreshList = async (): Promise<void> => {
    try {
      const reply = await getDesign<DesignsReply>('/designs')
      setDesigns(reply.designs)
    } catch { /* 列表刷新失败不影响当前设计 */ }
  }
  const refreshBooks = async (): Promise<void> => {
    try {
      const reply = await getDesign<{ readonly books: readonly ShelfBook[] }>('/books')
      setBooks(reply.books)
    } catch { /* 书库不可用时仍可用粘贴文本 */ }
  }
  const refreshTopics = async (): Promise<void> => {
    try {
      const reply = await request<{ readonly topics: readonly StudyTopicBrief[] }>('/topics', { patience: 10_000 }, 'study')
      setTopics(reply.topics.filter((topic) => topic.deletedAt === undefined))
    } catch { /* 没有原有课程时只显示不可绑定 */ }
  }
  const applyDesign = (next: AdvancedDesign): void => {
    setDesign(next)
    void refreshList()
  }
  const resetTransient = (): void => {
    setError(null); setNotice(null); setConfirmAction(null); setConfirmDelete(false)
    setEditing(false); setEditSaved(null); setView('map'); setRole('auto')
    setPasted(''); setPastedName('')
  }
  const loadDesign = async (id: string): Promise<void> => {
    setBusy('load'); setError(null); setNotice(null); setConfirmAction(null); setConfirmDelete(false)
    try {
      const reply = await getDesign<DesignReply>(`/design?id=${encodeURIComponent(id)}`)
      resetTransient()
      setDesign(reply.design)
      setCreating(false)
      setSelectedId(reply.design.blueprint?.nodes[0]?.id ?? null)
    } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
  }

  const toggleOpen = (): void => {
    const next = !open
    setOpen(next)
    if (!next || loaded) return
    setLoaded(true)
    setError(null)
    void refreshBooks()
    void refreshTopics()
    void (async () => {
      setBusy('list')
      try {
        const reply = await getDesign<DesignsReply>('/designs')
        setDesigns(reply.designs)
        const first = reply.designs[0]
        if (first) await loadDesign(first.id)
        else { setCreating(true); setTopic(seedTopic); setKind(seedKind) }
      } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
    })()
  }
  const startCreate = (): void => {
    setCreating(true); setConfirmDelete(false); setConfirmAction(null); setTopic(seedTopic); setKind(seedKind); setError(null); setNotice(null)
  }
  const createDesign = (): void => {
    const title = topic.trim()
    if (title === '') { setError('请先填写想深入设计的主题。'); return }
    setBusy('create'); setError(null); setNotice(null)
    void (async () => {
      try {
        const reply = await postDesign<DesignReply>('/create', { topic: title, kind, locale: 'zh' })
        resetTransient()
        setDesign(reply.design)
        setCreating(false)
        setSelectedId(null)
        await refreshList()
      } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
    })()
  }

  const run = async (key: string, work: () => Promise<void>): Promise<void> => {
    if (busy !== null) return
    setBusy(key); setError(null); setNotice(null)
    try { await work() } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
  }
  const courseTools = useAdvancedCourse(design, open, applyDesign, run)
  const chapterTools = useChapterOrder(design, applyDesign, run, setNotice)
  const researchTools = useAdvancedResearch(design, applyDesign, run, setNotice)

  const importShelfBook = async (bookId: string, ocr: boolean): Promise<boolean> => {
    if (!design) return false
    setBusy(ocr ? 'ocr' : 'import'); setError(null); setNotice(null)
    try {
      const reply = await postDesign<BookImportReply>('/material/from-book', { designId: design.id, bookId, role, ocr }, 360_000)
      applyDesign(reply.design)
      setConfirmAction(null); setPendingOcrBook(null); setEditing(false); setEditSaved(null)
      const info = reply.info
      const added = reply.design.materials.find((material) => material.bookId === bookId) ?? reply.design.materials[reply.design.materials.length - 1]
      if (info && added) {
        const missing = info.unreadablePages.length > 0 ? `；有 ${info.unreadablePages.length} 页没有文字，可在下方“已有的书库资料”里点“识别未读页并导入”` : ''
        setNotice(`已导入「${added.name}」：${info.readPages}/${info.pages} 页有可提取文字${missing}${info.truncated ? '；原书超过单份保存上限，保存的正文已截断' : ''}。`)
      }
      void refreshBooks()
      return true
    } catch (caught) {
      setError(messageOf(caught)); setPendingOcrBook(null); setConfirmAction(null)
      void refreshBooks()
      return false
    } finally { setBusy(null) }
  }
  const onPickFiles = (files: FileList | null): void => {
    if (!files || files.length === 0 || !design) return
    const list = Array.from(files)
    void (async () => {
      const images = list.filter(isPictureFile)
      for (const file of list.filter((one) => !isPictureFile(one))) {
        setBusy('import'); setError(null); setNotice(null)
        try {
          const book = isTextFile(file) ? await putTextBook(file.name, await file.text()) : await putBook(file)
          await importShelfBook(book.id, false)
        } catch (caught) { setError(messageOf(caught)); setBusy(null); void refreshBooks() }
      }
      if (images.length > 0) {
        if (images.length > 30) { setError('一次最多上传 30 张照片或扫描页，请分批上传。'); return }
        setBusy('import'); setError(null); setNotice(null)
        try {
          const book = await putPhotos(images, `资料照片（${images.length} 张）`)
          await importShelfBook(book.id, false)
        } catch (caught) { setError(messageOf(caught)); setBusy(null); void refreshBooks() }
      }
    })()
  }
  const confirmOcr = (): void => {
    if (pendingOcrBook) void importShelfBook(pendingOcrBook.id, true)
  }
  const addPasted = (): void => {
    const text = pasted.trim()
    if (text === '') { setError('粘贴框里还没有内容。'); return }
    if (!design) return
    if (design.materials.length >= MAX_MATERIALS) { setError(`一个设计最多上传 ${MAX_MATERIALS} 份资料。`); return }
    const name = pastedName.trim() || '粘贴的资料'
    setBusy('upload'); setError(null); setNotice(null)
    void (async () => {
      try {
        const book = await putTextBook(name, text)
        const ok = await importShelfBook(book.id, false)
        if (ok) { setPasted(''); setPastedName('') }
      } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
    })()
  }
  const removeMaterial = (materialId: string): void => {
    if (!design) return
    void run(`remove:${materialId}`, async () => {
      const reply = await postDesign<DesignReply>('/material/remove', { designId: design.id, materialId })
      applyDesign(reply.design)
      setConfirmAction(null); setEditing(false); setEditSaved(null)
    })
  }
  const setMaterialScope = (mode: 'all' | 'first10'): void => {
    if (!design) return
    void run('material-scope', async () => {
      const reply = await postDesign<DesignReply>('/material-scope', { designId: design.id, mode })
      applyDesign(reply.design)
      setNotice(mode === 'first10'
        ? '已选择只用前 10 份资料；其余资料仍保留，但本次不参与体检、蓝图和正式课程。'
        : '已选择全部资料参与；会先全量读完已保存的正文，再生成体检和蓝图。')
    })
  }

  const runAudit = (): void => {
    if (!design) return
    void run('audit', async () => {
      const reply = await postDesign<DesignReply>('/audit', { designId: design.id }, 3_600_000)
      resetTransient()
      applyDesign(reply.design)
      setSelectedId(null)
    })
  }
  const runExam = (): void => {
    if (!design) return
    void run('exam', async () => {
      const reply = await postDesign<DesignReply>('/exam/analyze', { designId: design.id }, 3_600_000)
      resetTransient()
      applyDesign(reply.design)
      setNotice('往年卷分析完成。考点和题目统计已保存为只读数据；如果已有知识蓝图，建议重新生成一次，让权重参考最新统计。')
    })
  }
  const chooseGap = (gapId: string, choice: 'add-material' | 'approve-web-research' | 'continue-with-current'): void => {
    if (!design) return
    void run(`gap:${gapId}`, async () => {
      const reply = await postDesign<DesignReply>('/gap', { designId: design.id, gapId, choice })
      applyDesign(reply.design)
    })
  }

  const saveIntake = (): Promise<AdvancedDesign | null> => {
    if (!design) return Promise.resolve(null)
    const payload = {
      foundation: intake.foundation.trim(), goal: intake.goal.trim(), timeAvailable: intake.timeAvailable.trim(),
      ...(intake.examRequirement.trim() === '' ? {} : { examRequirement: intake.examRequirement.trim() }),
    }
    if (payload.foundation === '' || payload.goal === '' || payload.timeAvailable === '') {
      setError('请先填写当前基础、学习目标和可用时间（考试要求可留空）。'); return Promise.resolve(null)
    }
    return postDesign<DesignReply>('/intake', { designId: design.id, intake: payload }).then((reply) => { applyDesign(reply.design); return reply.design }).catch((caught) => { setError(messageOf(caught)); return null })
  }
  const saveIntakeOnly = (): void => {
    void run('intake', async () => { const saved = await saveIntake(); if (saved) setNotice('学习目标已保存。') })
  }
  const generateBlueprint = (): void => {
    if (!design) return
    setBusy('blueprint'); setError(null); setNotice(null)
    void (async () => {
      try {
        const payload = {
          foundation: intake.foundation.trim(), goal: intake.goal.trim(), timeAvailable: intake.timeAvailable.trim(),
          ...(intake.examRequirement.trim() === '' ? {} : { examRequirement: intake.examRequirement.trim() }),
        }
        if (payload.foundation === '' || payload.goal === '' || payload.timeAvailable === '') throw new Error('请先填写当前基础、学习目标和可用时间（考试要求可留空）。')
        const saved = await postDesign<DesignReply>('/intake', { designId: design.id, intake: payload })
        applyDesign(saved.design)
        const reply = await postDesign<DesignReply>('/blueprint', { designId: design.id }, 3_600_000)
        resetTransient()
        applyDesign(reply.design)
        setSelectedId(reply.design.blueprint?.nodes[0]?.id ?? null)
        setNotice('知识蓝图已生成。请先查看、修改并确认权重，未确认不会排课。')
      } catch (caught) { setError(messageOf(caught)) } finally { setBusy(null) }
    })()
  }
  const saveEdit = (nodeId: string, patch: EditPatch): void => {
    if (!design) return
    const title = design.blueprint?.nodes.find((one) => one.id === nodeId)?.title ?? nodeId
    void run('edit', async () => {
      const reply = await postDesign<DesignReply>('/blueprint/edit', {
        designId: design.id, nodeId, weight: patch.weight, timeShare: patch.timeShare, prereqIds: patch.prereqIds, note: patch.note,
      })
      applyDesign(reply.design)
      setEditSaved(title)
    })
  }
  const undoBlueprint = (): void => {
    if (!design) return
    void run('undo', async () => {
      const reply = await postDesign<DesignReply>('/blueprint/undo', { designId: design.id })
      applyDesign(reply.design)
      setEditSaved(null)
      const nodes = reply.design.blueprint?.nodes ?? []
      setSelectedId((current) => (current && nodes.some((one) => one.id === current) ? current : nodes[0]?.id ?? null))
    })
  }
  const replanRoute = (): void => {
    if (!design) return
    void run('replan', async () => {
      const reply = await postDesign<DesignReply>('/blueprint/replan', { designId: design.id })
      applyDesign(reply.design)
      setEditSaved(null)
      setNotice('已按新权重/章节顺序重排路线；未学课节已重新安排，已开始课节保持不变。')
    })
  }
  const confirmRoute = (): void => {
    if (!design) return
    void run('confirm', async () => {
      const reply = await postDesign<DesignReply>('/confirm', { designId: design.id })
      applyDesign(reply.design)
      setConfirmAction(null)
      setNotice('权重已确认，课程路线已按确认的权重和先修关系生成；已有正式课程的未学课节同步重排，已开始课节保持不变。')
      void refreshTopics()
    })
  }
  const startDirectResearch = (): void => { if (!design) return; void run('research-plan', async () => { const reply = await postDesign<DesignReply>('/research/plan', { designId: design.id }); applyDesign(reply.design) }) }
  const cancelRunning = (): void => {
    if (!design || busy === null) return
    void postDesign<{ readonly cancelled: boolean }>('/cancel', { designId: design.id }, 5000)
      .then((reply) => { if (reply.cancelled) setNotice('已请求取消当前操作，正在停止…') })
      .catch(() => undefined)
  }
  const linkSession = (sessionId: string): void => {
    if (!design || sessionId === '') return
    void run('link', async () => {
      const check = await postDesign<LinkCheckReply>('/link-check', { designId: design.id, sessionId })
      if (check.conflicts.length > 0) { setPendingLink({ sessionId, conflicts: check.conflicts }); return }
      const reply = await postDesign<DesignReply>('/link', { designId: design.id, sessionId })
      applyDesign(reply.design)
      const topic = topics.find((one) => one.sessionId === sessionId)
      setNotice(`已把确认权重绑定到「${topic?.title ?? sessionId}」。它的原有课程/白板讲解与练习会参考这些权重（不改旧课程路线和记录）。`)
    })
  }
  const confirmLink = (policy: 'advanced' | 'existing' | 'cancel'): void => {
    if (!design || !pendingLink) return
    if (policy === 'cancel') { setPendingLink(null); setNotice('已取消绑定：没有把权重应用到原课程/白板。'); return }
    const { sessionId } = pendingLink
    void run('link', async () => {
      const reply = await postDesign<DesignReply>('/link', { designId: design.id, sessionId, policy })
      applyDesign(reply.design)
      setPendingLink(null)
      setNotice(policy === 'advanced'
        ? '已绑定：矛盾处以深度学习设计为准，原课程路线与记录仍不改。'
        : '已绑定：矛盾处以原课程为准，权重只在不相矛盾处作为建议。')
    })
  }
  const deleteDesign = (): void => {
    if (!design) return
    void run('delete', async () => {
      await postDesign<RemoveReply>('/remove-design', { designId: design.id })
      resetTransient()
      setDesign(null); setConfirmDelete(false); setSelectedId(null)
      const reply = await getDesign<DesignsReply>('/designs')
      setDesigns(reply.designs)
      const first = reply.designs[0]
      if (first) await loadDesign(first.id)
      else { setCreating(true); setTopic(seedTopic); setKind(seedKind) }
    })
  }

  const bp = design?.blueprint
  const selectedNode = bp?.nodes.find((one) => one.id === selectedId) ?? null
  const originalNode = selectedNode ? design?.originalBlueprint?.nodes.find((one) => one.id === selectedNode.id) : undefined
  const pendingGaps = design?.gaps.filter((gap) => gap.status === 'pending') ?? []
  const auditByMaterial = new Map<string, AuditMaterial>((design?.audit?.materials ?? []).map((entry) => [entry.name, entry]))
  const stage = design ? stageStep(design) : 0
  const canCancel = busy === 'audit' || busy === 'blueprint' || busy === 'exam' || busy === 'import' || busy === 'ocr' || (busy?.startsWith('research:') ?? false)
  const busyLabel = advancedBusyLabel(busy)

  return {
    open, loaded, designs, design, creating, topic, kind, busy, busyLabel, error, notice, confirmAction, confirmDelete,
    role, pasted, pastedName, fileInput, view, selectedId, editing, editSaved, intake,
    bp, selectedNode, originalNode, pendingGaps, auditByMaterial, stage, canCancel, books, pendingOcrBook, topics, pendingLink,
    setTopic, setKind, setError, setConfirmAction, setConfirmDelete, setRole, setPasted, setPastedName, setCreating,
    setView, setSelectedId, setEditing, setEditSaved, setIntake, setPendingOcrBook,
    toggleOpen, startCreate, createDesign, loadDesign, deleteDesign, onPickFiles, addPasted, removeMaterial, setMaterialScope,
    runAudit, runExam, chooseGap, ...researchTools, saveIntakeOnly, generateBlueprint, saveEdit, undoBlueprint, replanRoute, confirmRoute,
    confirmOcr, cancelRunning, linkSession, confirmLink, importShelfBook, startDirectResearch, ...courseTools, ...chapterTools,
  }
}

export type AdvancedController = ReturnType<typeof useAdvancedPanel>
