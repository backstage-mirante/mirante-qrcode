import { IconLink, IconUsers, IconWifi } from "@tabler/icons-react"
import { useState } from "react"

import { ManualContacts } from "@renderer/components/manual-contacts"
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from "@renderer/components/ui/tabs"
import { UrlComposer } from "@renderer/components/url-composer"
import { WifiComposer } from "@renderer/components/wifi-composer"
import type { ManualContact } from "@shared/contracts"
import type { QrEntry } from "@shared/qr-core"

type ComposerTab = "url" | "manual" | "wifi"

interface EntryComposerProps {
  urlText: string
  urlEntries: QrEntry[]
  urlInvalidCount: number
  contacts: ManualContact[]
  contactEntries: QrEntry[]
  contactInvalidCount: number
  disabled?: boolean
  /** A aba Wi-Fi existe apenas na versão web. */
  wifiEnabled: boolean
  canGenerate: boolean
  onUrlChange: (value: string) => void
  onContactsChange: (contacts: ManualContact[]) => void
  onGenerate: () => void
}

export function EntryComposer({
  urlText,
  urlEntries,
  urlInvalidCount,
  contacts,
  contactEntries,
  contactInvalidCount,
  disabled,
  wifiEnabled,
  canGenerate,
  onUrlChange,
  onContactsChange,
  onGenerate,
}: EntryComposerProps) {
  const [tab, setTab] = useState<ComposerTab>("url")

  return (
    <section className="mt-4 rounded-2xl border border-white/[.08] bg-white/[.035] p-4">
      <Tabs
        value={tab}
        onValueChange={(next) =>
          setTab(next === "manual" || next === "wifi" ? next : "url")
        }
      >
        <TabsList aria-label="Forma de entrada">
          <TabsTab value="url">
            <IconLink /> URL
          </TabsTab>
          <TabsTab value="manual">
            <IconUsers /> Manual
          </TabsTab>
          {wifiEnabled && (
            <TabsTab value="wifi">
              <IconWifi /> Wi-Fi
            </TabsTab>
          )}
          <TabsIndicator />
        </TabsList>

        <TabsPanel className="mt-4" value="url">
          <UrlComposer
            canGenerate={canGenerate}
            disabled={disabled}
            entries={urlEntries}
            invalidCount={urlInvalidCount}
            value={urlText}
            onChange={onUrlChange}
            onGenerate={onGenerate}
          />
        </TabsPanel>

        <TabsPanel className="mt-4" value="manual">
          <ManualContacts
            canGenerate={canGenerate}
            contacts={contacts}
            disabled={disabled}
            entries={contactEntries}
            invalidCount={contactInvalidCount}
            onChange={onContactsChange}
            onGenerate={onGenerate}
          />
        </TabsPanel>

        {wifiEnabled && (
          <TabsPanel keepMounted className="mt-4" value="wifi">
            <WifiComposer />
          </TabsPanel>
        )}
      </Tabs>
    </section>
  )
}
