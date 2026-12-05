import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  createExamination,
  listExaminations,
  getExamination,
  assessExamEyeQuality,
  predictExamEye,
} from '../services/api';
import { useAuth } from './AuthContext';

const ScreeningContext = createContext(null);

export function ScreeningProvider({ children }) {
  const { isAuthenticated, profile } = useAuth();
  const [examinations, setExaminations] = useState([]);
  const [activeExam, setActiveExam] = useState(null);
  const [loadingExams, setLoadingExams] = useState(false);
  const [workingEye, setWorkingEye] = useState(null);
  const [error, setError] = useState(null);

  const refreshExaminations = useCallback(async () => {
    if (!isAuthenticated || !profile) {
      setExaminations([]);
      setActiveExam(null);
      return;
    }
    setLoadingExams(true);
    try {
      const res = await listExaminations();
      const list = res.examinations || [];
      setExaminations(list);
      setActiveExam((prev) => {
        if (!prev) return list[0] || null;
        return list.find((e) => e.examination.id === prev.examination.id) || list[0] || null;
      });
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingExams(false);
    }
  }, [isAuthenticated, profile]);

  useEffect(() => {
    refreshExaminations();
  }, [refreshExaminations]);

  const startNewExamination = async (notes = '') => {
    const res = await createExamination({ notes });
    const created = await getExamination(res.examination.id);
    setActiveExam(created);
    await refreshExaminations();
    return created;
  };

  const selectExamination = async (examId) => {
    const detail = await getExamination(examId);
    setActiveExam(detail);
    return detail;
  };

  const reloadActiveExam = async (examId) => {
    const targetId = examId || activeExam?.examination?.id;
    if (!targetId) return null;
    const detail = await getExamination(targetId);
    setActiveExam(detail);
    await refreshExaminations();
    return detail;
  };

  const runEyeQualityAssessment = async (examId, eyeSide) => {
    setWorkingEye(`iqa-${eyeSide}`);
    setError(null);
    try {
      const res = await assessExamEyeQuality(examId, eyeSide);
      await reloadActiveExam(examId);
      return res;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setWorkingEye(null);
    }
  };

  const runEyePrediction = async (examId, eyeSide) => {
    setWorkingEye(`predict-${eyeSide}`);
    setError(null);
    try {
      const res = await predictExamEye(examId, eyeSide);
      await reloadActiveExam(examId);
      return res;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setWorkingEye(null);
    }
  };

  return (
    <ScreeningContext.Provider
      value={{
        examinations,
        activeExam,
        setActiveExam,
        loadingExams,
        workingEye,
        error,
        setError,
        refreshExaminations,
        startNewExamination,
        selectExamination,
        reloadActiveExam,
        runEyeQualityAssessment,
        runEyePrediction,
      }}
    >
      {children}
    </ScreeningContext.Provider>
  );
}

export function useScreening() {
  const ctx = useContext(ScreeningContext);
  if (!ctx) throw new Error('useScreening must be used inside ScreeningProvider');
  return ctx;
}
