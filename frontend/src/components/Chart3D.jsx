/**
 * Chart3D.jsx — Reusable ECharts-GL 3D Chart Wrapper
 * Supports: bar3D, scatter3D, surface, globe
 */
import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import 'echarts-gl';

export default function Chart3D({ option, style = {}, className = '' }) {
  const ref = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    if (!chartRef.current) {
      chartRef.current = echarts.init(ref.current, null, { renderer: 'canvas' });
    }
    chartRef.current.setOption(option, true);
  }, [option]);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      chartRef.current?.resize();
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{ width: '100%', height: '100%', minHeight: 200, ...style }}
    />
  );
}

/* ── Pre-built option factories ─────────────────────────────────────────── */

/**
 * Port Congestion 3D Bar Chart
 * X = Port, Y = Hour, Z = Queue Depth
 */
export function portCongestion3DOption({ ports, hours, data }) {
  return {
    backgroundColor: 'transparent',
    tooltip: {},
    visualMap: {
      max: 100, min: 0,
      inRange: { color: ['#06D6A0','#48CAE4','#FFB703','#FF5400','#FF0055'] },
      textStyle: { color: '#94a3b8', fontSize: 9 },
    },
    xAxis3D: { type: 'category', data: ports, axisLabel: { color: '#94a3b8', fontSize: 9 }, name: 'Port', nameTextStyle: { color: '#64748b' } },
    yAxis3D: { type: 'category', data: hours,  axisLabel: { color: '#94a3b8', fontSize: 9 }, name: 'Hour', nameTextStyle: { color: '#64748b' } },
    zAxis3D: { type: 'value',                  axisLabel: { color: '#94a3b8', fontSize: 9 }, name: 'Queue %', nameTextStyle: { color: '#64748b' } },
    grid3D: {
      boxWidth: 180, boxDepth: 80, boxHeight: 80,
      light: { main: { intensity: 1.2, shadow: true }, ambient: { intensity: 0.4 } },
      viewControl: { autoRotate: true, autoRotateSpeed: 4, distance: 250, alpha: 22, beta: 30 },
      axisLine: { lineStyle: { color: '#3A506B' } },
      axisPointer: { lineStyle: { color: '#00F0FF' } },
      splitLine: { lineStyle: { color: 'rgba(58,80,107,0.3)' } },
    },
    series: [{
      type: 'bar3D', data,
      shading: 'lambert',
      label: { show: false },
      emphasis: { label: { show: true, textStyle: { color: '#fff', fontSize: 10 } }, itemStyle: { color: '#00F0FF' } },
      itemStyle: { opacity: 0.9 },
    }],
  };
}

/**
 * Pareto Frontier 3D Scatter
 * X = Duration, Y = Fuel, Z = Risk Score
 */
export function pareto3DOption(data) {
  return {
    backgroundColor: 'transparent',
    tooltip: {
      formatter: p => `${p.data[3]}<br/>Time: ${p.data[0]}h<br/>Fuel: ${p.data[1]}MT<br/>Risk: ${p.data[2]}`,
    },
    xAxis3D: { type: 'value', name: 'Duration (h)', axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    yAxis3D: { type: 'value', name: 'Fuel (MT)',    axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    zAxis3D: { type: 'value', name: 'Risk Score',  axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    grid3D: {
      boxWidth: 160, boxDepth: 120, boxHeight: 100,
      viewControl: { autoRotate: true, autoRotateSpeed: 5, distance: 220 },
      light: { main: { intensity: 1.3 }, ambient: { intensity: 0.5 } },
      axisLine: { lineStyle: { color: '#3A506B' } },
      splitLine: { lineStyle: { color: 'rgba(58,80,107,0.2)' } },
    },
    series: [{
      type: 'scatter3D',
      data,
      symbolSize: 16,
      itemStyle: { color: p => p.data[4] || '#00F0FF', opacity: 0.85 },
      label: {
        show: true,
        formatter: p => p.data[3],
        textStyle: { color: '#fff', fontSize: 8, borderWidth: 0 },
        position: 'top',
      },
    }],
  };
}

/**
 * Vessel AIS 3D scatter (lat, lng, speed) for trajectory pages
 */
export function vesselScatter3DOption(data) {
  return {
    backgroundColor: 'transparent',
    tooltip: {},
    visualMap: {
      max: 25, min: 0,
      dimension: 2,
      inRange: { color: ['#06D6A0','#48CAE4','#FFB703','#FF0055'] },
      textStyle: { color: '#94a3b8', fontSize: 9 },
    },
    xAxis3D: { type: 'value', name: 'Longitude', axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    yAxis3D: { type: 'value', name: 'Latitude',  axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    zAxis3D: { type: 'value', name: 'Speed (kts)', axisLabel: { color: '#94a3b8', fontSize: 9 }, nameTextStyle: { color: '#64748b' } },
    grid3D: {
      boxWidth: 200, boxDepth: 120, boxHeight: 80,
      viewControl: { autoRotate: true, autoRotateSpeed: 3 },
      light: { main: { intensity: 1.2 }, ambient: { intensity: 0.4 } },
      axisLine: { lineStyle: { color: '#3A506B' } },
      splitLine: { lineStyle: { color: 'rgba(58,80,107,0.2)' } },
    },
    series: [{
      type: 'scatter3D',
      data,
      symbolSize: 10,
      itemStyle: { opacity: 0.8 },
    }],
  };
}
