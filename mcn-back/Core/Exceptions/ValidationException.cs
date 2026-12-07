namespace Core.Exceptions
{
    public class ValidationException : Exception
    {
        public ValidationException(IDictionary<string, string[]> errors)
            : base("Se presentaron uno o más errores de validación.")
        {
            Errors = errors;
        }

        public IDictionary<string, string[]> Errors { get; }
    }
}
