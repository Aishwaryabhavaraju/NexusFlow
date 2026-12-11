import React, { useState, useRef, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useNodesState, useEdgesState } from '@xyflow/react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import MainLayout from './components/layout/MainLayout.jsx';
import ToastContainer from './components/common/ToastContainer.jsx';
import BuilderPage from './pages/BuilderPage.jsx';
import PipelinesPage from './pages/PipelinesPage.jsx';
import TemplatesPage from './pages/TemplatesPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import { validatePipelineGraph } from './utils/graphValidator.js';
import { serializePipelineToJSON } from './utils/jsonSerializer.js';
import { initialDemoNodes, initialDemoEdges } from './utils/nodeDefaults.js';
import { submitPipelineToCompiler, savePipeline } from './services/pipelineApi.js';
import './App.css';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppRoutes() {
  const [pipelineName, setPipelineName] = useState('Turbine Vibration & Safety Interlock v1');
  const [nodes, setNodes, onNodesChange] = useNodesState(initialDemoNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialDemoEdges);

  const [validationResult, setValidationResult] = useState(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [simMessage, setSimMessage] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const messageTimerRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ variant = 'info', title, message, duration = 4000 }) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, message }]);
      if (duration > 0) {
        setTimeout(() => dismissToast(id), duration);
      }
    },
    [dismissToast]
  );

  const showTimedMessage = useCallback((msg, duration = 6000) => {
    if (messageTimerRef.current) {
      clearTimeout(messageTimerRef.current);
    }
    setSimMessage(msg);
    if (duration > 0) {
      messageTimerRef.current = setTimeout(() => {
        setSimMessage(null);
      }, duration);
    }
  }, []);

  const handleLoadPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setPipelineName(preset.name || 'Untitled Pipeline');
      setNodes(preset.nodes || []);
      setEdges(preset.edges || []);
      setValidationResult(null);
      showTimedMessage(`[LOADED] Loaded "${preset.name}" onto the graph canvas.`, 4000);
      addToast({
        variant: 'success',
        title: 'Pipeline Loaded',
        message: `"${preset.name}" loaded onto canvas.`
      });
    },
    [setNodes, setEdges, showTimedMessage, addToast]
  );

  // Validate handler triggered from Header
  const handleValidatePipeline = () => {
    const result = validatePipelineGraph(nodes, edges);
    setValidationResult(result);
    addToast({
      variant: result.isValid ? 'success' : 'error',
      title: result.isValid ? 'Validation Passed' : 'Validation Failed',
      message: result.isValid
        ? `All ${result.stats.totalNodes} nodes and ${result.stats.totalEdges} edges are valid.`
        : `Found ${result.errors.length} blocking error(s).`
    });
    return result;
  };

  // Validate the graph before allowing it to be saved
  const handleSavePipeline = async () => {
    const result = validatePipelineGraph(nodes, edges);
    setValidationResult(result);

    if (!result.isValid) {
      showTimedMessage(
        `[BLOCKED] Save Aborted: Cannot save pipeline with ${result.errors.length} validation error(s). All topological errors must be resolved first.`,
        6000
      );
      addToast({
        variant: 'error',
        title: 'Save Blocked',
        message: `Resolve ${result.errors.length} validation error(s) before saving.`
      });
      return;
    }

    setIsSaving(true);
    const serialized = serializePipelineToJSON(pipelineName, nodes, edges, {
      validationResult: result
    });

    try {
      localStorage.setItem('nexusflow_saved_pipeline', JSON.stringify(serialized));
      const res = await savePipeline(serialized);

      if (res.success) {
        const msg = res.isPlaceholder
          ? `[SAVED LOCALLY] Pipeline "${pipelineName}" validated & cached in frontend state. (Member 2 backend offline).`
          : `[SAVED] Pipeline "${pipelineName}" successfully persisted to backend storage.`;
        showTimedMessage(msg, 5000);
        addToast({
          variant: 'success',
          title: res.isPlaceholder ? 'Saved Locally' : 'Pipeline Saved',
          message: `"${pipelineName}" serialized and stored.`
        });
      } else {
        showTimedMessage(`[ERROR] Save failed: ${res.error}`, 6000);
        addToast({ variant: 'error', title: 'Save Failed', message: res.error });
      }
    } catch (e) {
      showTimedMessage(`[ERROR] Save failed: ${e.message}`, 6000);
      addToast({ variant: 'error', title: 'Save Failed', message: e.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportJson = () => {
    setIsExportModalOpen(true);
  };

  // Do not allow the Run button to proceed when validation fails
  const handleRunSimulation = async () => {
    const result = validatePipelineGraph(nodes, edges);
    setValidationResult(result);

    if (!result.isValid) {
      showTimedMessage(
        `[BLOCKED] Run Aborted: Pipeline failed validation (${result.errors.length} error${
          result.errors.length > 1 ? 's' : ''
        }). Correct the errors in the validation panel to proceed.`,
        7000
      );
      addToast({
        variant: 'error',
        title: 'Execution Blocked',
        message: `Fix ${result.errors.length} validation error(s) before submitting.`
      });
      return;
    }

    setIsCompiling(true);
    const serialized = serializePipelineToJSON(pipelineName, nodes, edges, {
      validationResult: result
    });

    try {
      const res = await submitPipelineToCompiler(serialized);

      if (res.success) {
        if (res.isPlaceholder) {
          showTimedMessage(
            `[SIMULATION ACTIVE] ${res.data.message}`,
            8000
          );
          addToast({
            variant: 'info',
            title: 'Placeholder Handshake Ready',
            message: 'Backend compiler offline; payload validated & ready for Member 1.'
          });
        } else {
          showTimedMessage(
            `[COMPILER SUCCESS] Member 1 RxJS compiler execution initiated (Stream ID: ${
              res.data.executionId || res.data.id || 'OK'
            }).`,
            8000
          );
          addToast({
            variant: 'success',
            title: 'Compiled Successfully',
            message: 'Pipeline submitted to Member 1 RxJS backend.'
          });
        }
      } else {
        showTimedMessage(`[COMPILER REJECTED] Member 1 compiler returned an error: ${res.error}`, 8000);
        addToast({ variant: 'error', title: 'Compiler Error', message: res.error });
      }
    } catch (e) {
      showTimedMessage(`[SUBMISSION ERROR] Failed to connect to compiler: ${e.message}`, 8000);
      addToast({ variant: 'error', title: 'Submission Error', message: e.message });
    } finally {
      setIsCompiling(false);
    }
  };

  const isValidationBlocked = Boolean(validationResult && !validationResult.isValid);

  return (
    <>
      <Routes>
        {/* Public Authentication Routes (with Guest Bypass) */}
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterPage />
            </PublicOnlyRoute>
          }
        />

        {/* Protected Studio Routes (Accessible by Signed-In Users OR Guests) */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout
                pipelineName={pipelineName}
                onNameChange={setPipelineName}
                onSave={handleSavePipeline}
                onValidate={handleValidatePipeline}
                onExportJson={handleExportJson}
                onRunSimulation={handleRunSimulation}
                isSaveDisabled={isValidationBlocked}
                isRunDisabled={isValidationBlocked}
                isSaving={isSaving}
                isCompiling={isCompiling}
              />
            </ProtectedRoute>
          }
        >
          <Route
            path="/"
            element={
              <BuilderPage
                pipelineName={pipelineName}
                onNameChange={setPipelineName}
                nodes={nodes}
                setNodes={setNodes}
                onNodesChange={onNodesChange}
                edges={edges}
                setEdges={setEdges}
                onEdgesChange={onEdgesChange}
                validationResult={validationResult}
                setValidationResult={setValidationResult}
                isExportModalOpen={isExportModalOpen}
                setIsExportModalOpen={setIsExportModalOpen}
                simMessage={simMessage}
                setSimMessage={setSimMessage}
                onSave={handleSavePipeline}
                onNotify={addToast}
              />
            }
          />
          <Route path="/builder" element={<Navigate to="/" replace />} />
          <Route
            path="/pipelines"
            element={<PipelinesPage onLoadPipeline={handleLoadPreset} />}
          />
          <Route
            path="/templates"
            element={<TemplatesPage onLoadTemplate={handleLoadPreset} />}
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
