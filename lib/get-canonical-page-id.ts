import { type ExtendedRecordMap } from 'notion-types'
import {
  getBlockParentPage,
  getBlockValue,
  getCanonicalPageId as getCanonicalPageIdImpl,
  parsePageId,
  uuidToId
} from 'notion-utils'

import { inversePageUrlOverrides, rootNotionPageId } from './config'

function getPageSegment(
  pageId: string,
  recordMap: ExtendedRecordMap,
  uuid: boolean
): string | undefined {
  const cleanPageId = parsePageId(pageId, { uuid: false })
  if (!cleanPageId) {
    return
  }

  const override = inversePageUrlOverrides[cleanPageId]
  if (override) {
    return override
  }

  return getCanonicalPageIdImpl(pageId, recordMap, { uuid }) ?? undefined
}

export function getCanonicalPageId(
  pageId: string,
  recordMap: ExtendedRecordMap,
  { uuid = true }: { uuid?: boolean } = {}
): string | undefined {
  const pageSegment = getPageSegment(pageId, recordMap, uuid)
  if (!pageSegment) {
    return
  }

  const block = getBlockValue(recordMap.block[pageId])
  if (!block || block.type !== 'page' || block.parent_table !== 'block') {
    return pageSegment
  }

  const flatPageSegment = getPageSegment(pageId, recordMap, false)
  if (!flatPageSegment) {
    return pageSegment
  }

  const ancestors: Array<{ segment: string; slug: string }> = []
  let parentPage = getBlockParentPage(block, recordMap)

  while (parentPage) {
    if (uuidToId(parentPage.id) === uuidToId(rootNotionPageId)) {
      break
    }

    if (parentPage.type !== 'page') {
      break
    }

    const parentSlug = getPageSegment(parentPage.id, recordMap, false)
    const parentSegment = getPageSegment(parentPage.id, recordMap, uuid)

    if (!parentSlug || !parentSegment) {
      break
    }

    ancestors.unshift({
      segment: parentSegment,
      slug: parentSlug
    })

    parentPage = getBlockParentPage(parentPage, recordMap)
  }

  if (!ancestors.some((ancestor) => ancestor.slug === flatPageSegment)) {
    return pageSegment
  }

  return [...ancestors.map((ancestor) => ancestor.segment), pageSegment].join(
    '/'
  )
}
