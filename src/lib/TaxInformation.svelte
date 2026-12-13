<script lang="ts">
    import {Input} from "$lib/components/ui/input";
    import * as Collapsible from "$lib/components/ui/collapsible";
    import * as Card from "$lib/components/ui/card";
    import {Button} from "$lib/components/ui/button";
    import {Label} from "$lib/components/ui/label";
    import {ChevronsUpDown} from "lucide-svelte";
    import type {OrgOnlyFields} from "$lib/modelUtils";

    // tax data of the selected org template, used only for {{placeholders}} (not sent to the API)
    let { orgOnlyFields = $bindable() }: {orgOnlyFields: OrgOnlyFields} = $props();
</script>

<Collapsible.Root>
    <div class="flex items-center justify-between space-x-4 px-4">
        <h4 class="text-sm font-semibold">Steuerdaten (Gemeinnützigkeit)</h4>

        <Collapsible.Trigger>
            <Button variant="ghost" size="sm" class="w-9 p-0">
                <ChevronsUpDown class="h-4 w-4" />
                <span class="sr-only">Toggle</span>
            </Button>
        </Collapsible.Trigger>
    </div>
    <Collapsible.Content>
        <Card.Root>
            <Card.Content>
                <div class="input-label">
                    <Label for="taxOffice">Finanzamt</Label>
                    <Input id="taxOffice" placeholder="z. B. Freising" bind:value={orgOnlyFields.taxOffice} />
                </div>
                <div class="input-label">
                    <Label for="taxNumber">Steuernummer</Label>
                    <Input id="taxNumber" placeholder="z. B. 115/107/12345 K03" bind:value={orgOnlyFields.taxNumber} />
                </div>
                <div class="input-label">
                    <Label for="taxNoticeDate">Datum Bescheid nach § 60a AO</Label>
                    <Input id="taxNoticeDate" placeholder="TT.MM.JJJJ" bind:value={orgOnlyFields.taxNoticeDate} />
                </div>
            </Card.Content>
        </Card.Root>
    </Collapsible.Content>
    <div class="h-4"></div>
</Collapsible.Root>
