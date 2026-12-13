<script lang="ts">
    import {DefaultApi, type LetterConfigModel, ResponseError} from "../api";
    import {Input} from "$lib/components/ui/input";
    import {Checkbox} from "$lib/components/ui/checkbox";
    import {Textarea} from "$lib/components/ui/textarea";
    import {Button} from "$lib/components/ui/button";
    import * as Select from "$lib/components/ui/select";
    import * as AlertDialog from "$lib/components/ui/alert-dialog";
    import * as Dialog from "$lib/components/ui/dialog";
    import * as Popover from "$lib/components/ui/popover";
    import {Separator} from "$lib/components/ui/separator";
    import { Label } from "$lib/components/ui/label";
    import {Circle} from 'svelte-loading-spinners';
    import "./createLetter.css";
    import {applyTemplate, emptyModel, getOrgOnlyFields, type OrgOnlyFields, validateModel} from "$lib/modelUtils";
    import {placeholderErrorMessage, previewProblemMarker, substitutePlaceholders} from "$lib/placeholders";
    import {contentTemplates, type ContentTemplate} from "$lib/contentTemplates";
    import Drawer from "$lib/Drawer.svelte";
    import Help from "$lib/Help.svelte";
    import MarkdownPreview from "$lib/MarkdownPreview.svelte";

    let apiClient = new DefaultApi();

    let downloadURL: string | undefined = $state();

    let formData: LetterConfigModel = $state(emptyModel);

    let errorDialogOpen = $state(false);
    let errorDialogMessage = $state("");
    let isLoading = $state(false);
    let selectedTemplate = $state("");
    let contentTemplateSelection = $state("");
    // org-only fields (tax data) of the selected org template, used for {{placeholders}}
    let orgOnlyFields: OrgOnlyFields = $state({});

    // values for {{placeholders}}: current form data (incl. edits in the drawer) plus org-only fields
    let placeholderValues = $derived({...orgOnlyFields, ...formData});
    let previewContent = $derived(substitutePlaceholders(formData.content, placeholderValues, previewProblemMarker).text);

    function addToContent(text: string) {
        formData.content += text;
    }

    function applyContentTemplate(template: ContentTemplate) {
        formData.title = template.title;
        addToContent(template.content);
    }

    function showErrorMessage(message: string) {
        errorDialogMessage = message;
        errorDialogOpen = true;
    }

    async function submitForm() {
        try {
            let error = validateModel(formData);
            if(error) {
                showErrorMessage(error)
                return;
            }
            const title = substitutePlaceholders(formData.title, placeholderValues);
            const content = substitutePlaceholders(formData.content, placeholderValues);
            const placeholderError = placeholderErrorMessage([...title.problems, ...content.problems]);
            if (placeholderError) {
                showErrorMessage(placeholderError);
                return;
            }
            isLoading = true;
            const response = await apiClient.apiV1LetterPostRaw({
                letterConfigModel: {...formData, title: title.text, content: content.text},
            });
            isLoading = false;
            if (response.raw.status !== 200) {
                showErrorMessage(`API Error: ${response.raw.status} ${response.raw.statusText}`);
            }
            const blob = await response.value()
            if (response.raw.headers.get('content-type') !== 'application/pdf' || !blob) {
                showErrorMessage('API Error: Invalid response');
            }
            if (downloadURL) URL.revokeObjectURL(downloadURL);
            downloadURL = URL.createObjectURL(blob);
            // Auto-trigger download
            const a = document.createElement('a');
            a.href = downloadURL;
            a.download = 'letter.pdf';
            a.click();
        } catch (error: ResponseError | any) {
            if (error instanceof ResponseError) {
                showErrorMessage(`API Error: ${error.response.status}: ${error.response.statusText} - ${await error.response.text() || 'No additional error message provided'}`);
            } else {
                showErrorMessage(`API Error: ${error}`);
            }
            isLoading = false;
        }
    }
</script>

<div class="page-layout">
<div class="container">
    <div class="form-header">
        <h1>Brief erstellen</h1>
        <div class="header-controls">
            <Select.Root type="single" onValueChange={(v: string) => { selectedTemplate = v; formData = applyTemplate(v, formData); orgOnlyFields = getOrgOnlyFields(v); }}>
                <Select.Trigger class="w-[180px]">
                    {selectedTemplate || "Vorlage wählen"}
                </Select.Trigger>
                <Select.Content>
                    <Select.Group>
                        <Select.Item value="Langenbach">Langenbach</Select.Item>
                        <Select.Item value="Freising">Freising</Select.Item>
                        <Select.Item value="Moosburg">Moosburg</Select.Item>
                        <Select.Item value="BezirkFS">Bezirk Freising</Select.Item>
                        <Select.Item value="Custom">Keine</Select.Item>
                    </Select.Group>
                </Select.Content>
            </Select.Root>
            <Drawer bind:formData={formData} bind:orgOnlyFields={orgOnlyFields} />
        </div>
    </div>

    <div class="content-templates">
        <span class="content-templates-label">Vorlage einfügen:</span>
        <!-- acts as an action menu: selection is reset after applying, so the same template can be inserted again -->
        <Select.Root type="single" bind:value={contentTemplateSelection} onValueChange={(label: string) => {
            const template = contentTemplates.find((t) => t.label === label);
            if (template) applyContentTemplate(template);
            contentTemplateSelection = "";
        }}>
            <Select.Trigger size="sm" class="w-[220px]" aria-label="Inhaltsvorlage einfügen">
                Inhaltsvorlage wählen
            </Select.Trigger>
            <Select.Content>
                <Select.Group>
                    {#each contentTemplates as template (template.label)}
                        <Select.Item value={template.label} label={template.label} />
                    {/each}
                </Select.Group>
            </Select.Content>
        </Select.Root>
    </div>

    <!-- Form fields -->
    <form onsubmit={submitForm}>
        <Input placeholder="Titel" bind:value={formData.title} />
        <Textarea placeholder="Inhalt" bind:value={formData.content} class="min-h-[200px]" />

        <div class="form-checkbox">
            <Checkbox id="singup" bind:checked={formData.includeSignUp} aria-labelledby="signup-label" />
            <Label id="signup-label" for="signup">Anmeldung anfügen</Label>
        </div>

        <Separator />
        <div class="button-group">
            <div class="left-buttons">
                <Button type="submit">PDF erstellen</Button>
                <Button type="button" onclick={() => {
                    if (downloadURL) {
                        const a = document.createElement('a');
                        a.href = downloadURL;
                        a.download = 'letter.pdf';
                        a.click();
                    }
                }}
                disabled={!downloadURL}
                variant={downloadURL ? "default" : "outline"}
                >PDF herunterladen</Button>
            </div>
        </div>
        <Separator />
        <Help />
    </form>
</div>

<div class="preview-panel">
    <h2 class="preview-title">Vorschau</h2>
    {#if formData.content}
        <MarkdownPreview content={previewContent} />
    {:else}
        <div class="preview-empty">Noch kein Inhalt vorhanden</div>
    {/if}
</div>
</div>

<AlertDialog.Root open={isLoading}>
    <AlertDialog.Content class="loading-dialog">
        <AlertDialog.Header>
            <AlertDialog.Title>Wird erstellt…</AlertDialog.Title>
            <AlertDialog.Description class="loading-circle">
                <Circle color="#000000" size="30"/>
            </AlertDialog.Description>
        </AlertDialog.Header>
    </AlertDialog.Content>
</AlertDialog.Root>

<AlertDialog.Root open={errorDialogOpen} onOpenChange={() => {errorDialogOpen=!errorDialogOpen}}>
    <AlertDialog.Content>
        <AlertDialog.Header>
            <AlertDialog.Title>Ein Fehler ist aufgetreten</AlertDialog.Title>
            <AlertDialog.Description>
                {errorDialogMessage}
            </AlertDialog.Description>
        </AlertDialog.Header>
        <AlertDialog.Footer>
            <AlertDialog.Cancel>Schließen</AlertDialog.Cancel>
        </AlertDialog.Footer>
    </AlertDialog.Content>
</AlertDialog.Root>
