import {
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import Chart from 'chart.js/auto';
import { SalesChartPoint } from '../../../core/models/dashboard.model';

@Component({
  selector: 'app-sales-chart',
  standalone: true,
  template: `
    <div class="relative h-64 w-full sm:h-72">
      <canvas #chartCanvas></canvas>
    </div>
  `,
})
export class SalesChartComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('chartCanvas');

  readonly points = input<SalesChartPoint[]>([]);
  readonly groupBy = input<'hour' | 'day'>('hour');

  private chartInstance: Chart | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.chartInstance?.destroy();
      this.chartInstance = null;
    });

    effect(() => {
      const canvas = this.canvasRef()?.nativeElement;
      const dataPoints = this.points();
      const granularity = this.groupBy();

      if (!canvas) {
        return;
      }

      this.renderChart(canvas, dataPoints, granularity);
    });
  }

  private renderChart(
    canvas: HTMLCanvasElement,
    dataPoints: SalesChartPoint[],
    granularity: 'hour' | 'day',
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height || 260);
    gradient.addColorStop(0, 'rgba(5, 150, 105, 0.16)');
    gradient.addColorStop(1, 'rgba(5, 150, 105, 0.0)');

    const labels = dataPoints.map((point) => this.formatLabel(point.date, granularity));
    const revenues = dataPoints.map((point) => point.revenue);

    this.chartInstance?.destroy();

    this.chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Omzet',
            data: revenues,
            borderColor: '#059669',
            backgroundColor: gradient,
            borderWidth: 2.25,
            fill: true,
            tension: 0.35,
            pointRadius: dataPoints.length <= 10 ? 3 : 0,
            pointHoverRadius: 5,
            pointBackgroundColor: '#059669',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#0F172A',
            titleColor: '#F8FAFC',
            bodyColor: '#FFFFFF',
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            callbacks: {
              label: (context) => {
                const value = Number(context.parsed.y ?? 0);
                const point = dataPoints[context.dataIndex];
                const formatted = new Intl.NumberFormat('id-ID', {
                  style: 'currency',
                  currency: 'IDR',
                  maximumFractionDigits: 0,
                }).format(value);
                const count = point?.transactions_count ?? 0;
                return `${formatted} (${count} transaksi)`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            border: {
              display: false,
            },
            ticks: {
              color: '#64748B',
              maxTicksLimit: granularity === 'hour' ? 8 : 7,
              font: {
                size: 11,
                family: 'Plus Jakarta Sans, sans-serif',
              },
            },
          },
          y: {
            beginAtZero: true,
            border: {
              display: false,
            },
            grid: {
              color: '#F1F5F9',
            },
            ticks: {
              color: '#64748B',
              maxTicksLimit: 5,
              font: {
                size: 11,
                family: 'Plus Jakarta Sans, sans-serif',
              },
              callback: (value) => {
                const num = Number(value);
                if (num >= 1_000_000) {
                  return `Rp ${(num / 1_000_000).toFixed(1)}jt`;
                }
                if (num >= 1_000) {
                  return `Rp ${(num / 1_000).toFixed(0)}rb`;
                }
                return `Rp ${num}`;
              },
            },
          },
        },
      },
    });
  }

  private formatLabel(rawDate: string, granularity: 'hour' | 'day'): string {
    if (granularity === 'hour') {
      return rawDate;
    }

    const parsed = new Date(`${rawDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return rawDate;
    }

    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
    }).format(parsed);
  }
}
