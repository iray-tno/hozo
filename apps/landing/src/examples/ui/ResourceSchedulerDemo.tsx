import { View } from '@hozo/core'
import { ResourceScheduler, type ScheduleBooking, type ScheduleResource } from '@hozo/ui'

const resources: ScheduleResource[] = [
  { id: 'studio-a', name: 'Studio A', subtitle: '4 seats · screen' },
  { id: 'lab-bench', name: 'Test Bench 2', subtitle: 'oscilloscope' },
  { id: 'van-1', name: 'Field Van', subtitle: 'electric' },
]

const bookings: ScheduleBooking[] = [
  {
    id: 'critique',
    resourceId: 'studio-a',
    title: 'Design critique',
    startMin: 540,
    endMin: 630,
    assignee: 'A. Sato',
    detail: 'Review updated onboarding layout and contrast tokens.',
  },
  {
    id: 'interview',
    resourceId: 'studio-a',
    title: 'Customer interview',
    startMin: 600,
    endMin: 660,
    assignee: 'K. Lin',
    detail: 'Overlaps Design critique by 30 minutes; move to a free slot.',
  },
  {
    id: 'calibration',
    resourceId: 'lab-bench',
    title: 'Sensor calibration',
    startMin: 600,
    endMin: 690,
    assignee: 'M. Patel',
    tone: 'neutral',
  },
  {
    id: 'delivery',
    resourceId: 'van-1',
    title: 'Site delivery',
    startMin: 660,
    endMin: 780,
    assignee: 'R. Gomez',
  },
]

export function ResourceSchedulerDemo() {
  return (
    <View className="w-full max-w-2xl">
      <ResourceScheduler
        title="Equipment & rooms · Tue"
        resources={resources}
        bookings={bookings}
        startMin={540}
        endMin={780}
        stepMin={60}
        defaultSelectedBookingId="interview"
      />
    </View>
  )
}
