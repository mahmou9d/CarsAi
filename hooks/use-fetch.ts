import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

interface UseFetchResult<TData, TArgs extends unknown[]> {
  data: TData | undefined;
  loading: boolean | null;
  error: Error | null;
  fn: (...args: TArgs) => Promise<void>;
  setData: Dispatch<SetStateAction<TData | undefined>>;
}

const useFetch = <TData = unknown, TArgs extends unknown[] = unknown[]>(
  cb: (...args: TArgs) => Promise<TData>,
): UseFetchResult<TData, TArgs> => {
  const [data, setData] = useState<TData | undefined>(undefined);
  const [loading, setLoading] = useState<boolean | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const fn = async (...args: TArgs): Promise<void> => {
    setLoading(true);
    setError(null);

    try {
      const response = await cb(...args);
      setData(response);
      setError(null);
    } catch (err) {
      const normalizedError =
        err instanceof Error ? err : new Error(String(err));
      setError(normalizedError);
      toast.error(normalizedError.message);
    } finally {
      setLoading(false);
    }
  };

  return { data, loading, error, fn, setData };
};

export default useFetch;

