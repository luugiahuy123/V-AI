import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PermissionGuard, ProtectedRoute, PublicOnlyRoute, SystemAdminGuard } from './guards';
import { ForbiddenPage } from './ForbiddenPage';
import { NotFoundPage } from './NotFoundPage';
import { WorkspaceLayout } from '@/layouts/WorkspaceLayout';
import { AdminLayout } from '@/layouts/AdminLayout';

// Lazy-loaded Feature Pages
const LoginPage = lazy(() =>
  import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const VerifyOtpPage = lazy(() =>
  import('@/features/auth/VerifyOtpPage').then((m) => ({ default: m.VerifyOtpPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const ChangePasswordPage = lazy(() =>
  import('@/features/auth/ChangePasswordPage').then((m) => ({
    default: m.ChangePasswordPage,
  })),
);

const ConversationWorkspacePage = lazy(() =>
  import('@/features/chat/ConversationWorkspacePage').then((m) => ({
    default: m.ConversationWorkspacePage,
  })),
);
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AssistantsDirectoryPage = lazy(() =>
  import('@/features/agents/AssistantsDirectoryPage').then((m) => ({
    default: m.AssistantsDirectoryPage,
  })),
);
const AssistantDetailPage = lazy(() =>
  import('@/features/agents/AssistantDetailPage').then((m) => ({
    default: m.AssistantDetailPage,
  })),
);

const AdminDashboardPage = lazy(() =>
  import('@/features/dashboard/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminAgentsPage = lazy(() =>
  import('@/features/agents/AdminAgentsPage').then((m) => ({
    default: m.AdminAgentsPage,
  })),
);
const AdminProvidersPage = lazy(() =>
  import('@/features/providers/AdminProvidersPage').then((m) => ({
    default: m.AdminProvidersPage,
  })),
);
const AdminModelsPage = lazy(() =>
  import('@/features/models/AdminModelsPage').then((m) => ({
    default: m.AdminModelsPage,
  })),
);
const AdminPromptsPage = lazy(() =>
  import('@/features/prompts/AdminPromptsPage').then((m) => ({
    default: m.AdminPromptsPage,
  })),
);

const AdminKnowledgeBasesPage = lazy(() =>
  import('@/features/knowledge/AdminKnowledgeBasesPage').then((m) => ({
    default: m.AdminKnowledgeBasesPage,
  })),
);
const AdminDocumentsPage = lazy(() =>
  import('@/features/knowledge/AdminDocumentsPage').then((m) => ({
    default: m.AdminDocumentsPage,
  })),
);
const AdminDataSourcesPage = lazy(() =>
  import('@/features/knowledge/AdminDataSourcesPage').then((m) => ({
    default: m.AdminDataSourcesPage,
  })),
);

const AdminApplicationsPage = lazy(() =>
  import('@/features/applications/AdminApplicationsPage').then((m) => ({
    default: m.AdminApplicationsPage,
  })),
);
const AdminToolsPage = lazy(() =>
  import('@/features/tools/AdminToolsPage').then((m) => ({
    default: m.AdminToolsPage,
  })),
);
const AdminDbSourcesPage = lazy(() =>
  import('@/features/db-intelligence/AdminDbSourcesPage').then((m) => ({
    default: m.AdminDbSourcesPage,
  })),
);
const AdminIntegrationLogsPage = lazy(() =>
  import('@/features/applications/AdminIntegrationLogsPage').then((m) => ({
    default: m.AdminIntegrationLogsPage,
  })),
);

const AdminUsagePage = lazy(() =>
  import('@/features/usage/AdminUsagePage').then((m) => ({
    default: m.AdminUsagePage,
  })),
);
const AdminBudgetsPage = lazy(() =>
  import('@/features/budgets/AdminBudgetsPage').then((m) => ({
    default: m.AdminBudgetsPage,
  })),
);
const AdminAiLogsPage = lazy(() =>
  import('@/features/audit/AdminAiLogsPage').then((m) => ({
    default: m.AdminAiLogsPage,
  })),
);

const AdminUsersPage = lazy(() =>
  import('@/features/users/AdminUsersPage').then((m) => ({
    default: m.AdminUsersPage,
  })),
);
const AdminRolesPage = lazy(() =>
  import('@/features/roles/AdminRolesPage').then((m) => ({
    default: m.AdminRolesPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import('@/features/audit/AdminAuditLogsPage').then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('@/features/settings/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
const AdminSmtpPage = lazy(() =>
  import('@/features/settings/AdminSmtpPage').then((m) => ({
    default: m.AdminSmtpPage,
  })),
);

const SystemSettingsLayout = lazy(() =>
  import('@/features/system-settings/SystemSettingsLayout').then((m) => ({
    default: m.SystemSettingsLayout,
  })),
);
const AiConnectionsPage = lazy(() =>
  import('@/features/system-settings/pages/AiConnectionsPage').then((m) => ({
    default: m.AiConnectionsPage,
  })),
);
const AiSystemPromptPage = lazy(() =>
  import('@/features/system-settings/pages/AiSystemPromptPage').then((m) => ({
    default: m.AiSystemPromptPage,
  })),
);
const AiMemorySettingsPage = lazy(() =>
  import('@/features/system-settings/pages/AiMemorySettingsPage').then((m) => ({
    default: m.AiMemorySettingsPage,
  })),
);
const AiAdvancedSettingsPage = lazy(() =>
  import('@/features/system-settings/pages/AiAdvancedSettingsPage').then((m) => ({
    default: m.AiAdvancedSettingsPage,
  })),
);
const AiAgentsSettingsPage = lazy(() =>
  import('@/features/system-settings/pages/AiAgentsSettingsPage').then((m) => ({
    default: m.AiAgentsSettingsPage,
  })),
);
const AiSystemsDataSourcesPage = lazy(() =>
  import('@/features/system-settings/pages/AiSystemsDataSourcesPage').then((m) => ({
    default: m.AiSystemsDataSourcesPage,
  })),
);
const AiKnowledgeHubPage = lazy(() =>
  import('@/features/system-settings/pages/AiKnowledgeHubPage').then((m) => ({
    default: m.AiKnowledgeHubPage,
  })),
);
const AiEmbeddingSyncPage = lazy(() =>
  import('@/features/system-settings/pages/AiEmbeddingSyncPage').then((m) => ({
    default: m.AiEmbeddingSyncPage,
  })),
);
const AiKnowledgeRetrievalLogsPage = lazy(() =>
  import('@/features/system-settings/pages/AiKnowledgeRetrievalLogsPage').then((m) => ({
    default: m.AiKnowledgeRetrievalLogsPage,
  })),
);
const AiUsageDashboardPage = lazy(() =>
  import('@/features/system-settings/pages/AiUsageDashboardPage').then((m) => ({
    default: m.AiUsageDashboardPage,
  })),
);

const PageLoader: React.FC = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="flex items-center gap-2.5 text-sm text-content-secondary">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span>Đang tải phân hệ V-AI...</span>
    </div>
  </div>
);

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/chat" replace />} />

          {/* Public Auth Routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>

          {/* Authenticated Routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/403" element={<ForbiddenPage />} />

            {/* AI Workspace Layout */}
            <Route element={<WorkspaceLayout />}>
              <Route path="/chat" element={<ConversationWorkspacePage />} />
              <Route path="/chat/:conversationId" element={<ConversationWorkspacePage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/assistants" element={<AssistantsDirectoryPage />} />
              <Route path="/assistants/:agentId" element={<AssistantDetailPage />} />
            </Route>

            {/* System Settings Workspace (System Admin Only) */}
            <Route element={<SystemAdminGuard />}>
              <Route path="/settings" element={<SystemSettingsLayout />}>
                <Route index element={<Navigate to="/settings/ai/connections" replace />} />
                <Route path="ai" element={<Navigate to="/settings/ai/connections" replace />} />
                <Route path="ai/connections" element={<AiConnectionsPage />} />
                <Route path="ai/system-prompt" element={<AiSystemPromptPage />} />
                <Route path="ai/memory" element={<AiMemorySettingsPage />} />
                <Route path="ai/advanced" element={<AiAdvancedSettingsPage />} />
                <Route path="ai/agents" element={<AiAgentsSettingsPage />} />
                <Route path="ai/systems" element={<AiSystemsDataSourcesPage />} />
                <Route path="ai/knowledge" element={<AiKnowledgeHubPage />} />
                <Route path="ai/embedding-sync" element={<AiEmbeddingSyncPage />} />
                <Route path="ai/retrieval-logs" element={<AiKnowledgeRetrievalLogsPage />} />
                <Route path="ai/usage" element={<AiUsageDashboardPage />} />
                <Route
                  path="ai/overview"
                  element={<Navigate to="/settings/ai/connections" replace />}
                />
                <Route
                  path="ai/providers"
                  element={<Navigate to="/settings/ai/connections" replace />}
                />
                <Route
                  path="ai/credentials"
                  element={<Navigate to="/settings/ai/connections" replace />}
                />
                <Route
                  path="ai/models"
                  element={<Navigate to="/settings/ai/connections" replace />}
                />
                <Route
                  path="ai/defaults"
                  element={<Navigate to="/settings/ai/advanced" replace />}
                />
              </Route>
            </Route>

            {/* Admin Portal Layout (Permission Guarded) */}
            <Route element={<PermissionGuard requireAdminPortal />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />

                <Route path="agents" element={<AdminAgentsPage />} />
                <Route path="providers" element={<AdminProvidersPage />} />
                <Route path="models" element={<AdminModelsPage />} />
                <Route path="prompts" element={<AdminPromptsPage />} />

                <Route path="knowledge-bases" element={<AdminKnowledgeBasesPage />} />
                <Route path="documents" element={<AdminDocumentsPage />} />
                <Route path="data-sources" element={<AdminDataSourcesPage />} />

                <Route path="applications" element={<AdminApplicationsPage />} />
                <Route path="tools" element={<AdminToolsPage />} />
                <Route path="db-sources" element={<AdminDbSourcesPage />} />
                <Route path="integration-logs" element={<AdminIntegrationLogsPage />} />

                <Route path="usage" element={<AdminUsagePage />} />
                <Route path="budgets" element={<AdminBudgetsPage />} />
                <Route path="ai-logs" element={<AdminAiLogsPage />} />

                <Route path="users" element={<AdminUsersPage />} />
                <Route path="roles" element={<AdminRolesPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="smtp" element={<AdminSmtpPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>
            </Route>
          </Route>

          {/* Fallback 404 */}
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
